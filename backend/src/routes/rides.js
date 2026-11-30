import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Ride from "../models/Ride.js";
import Driver from "../models/Driver.js";
import { requireAuth, requireDriver } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { validate } from "../middleware/validate.js";
import { haversineKm, estimateFare, canReachPickup, VEHICLES } from "../lib/geo.js";

const router = Router();
router.use(requireAuth);

router.param("id", (_req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid ride ID" });
  }
  next();
});

const point = z.object({
  address: z.string().min(1).max(300),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const estimateSchema = z.object({
  pickup: point,
  drop: point,
  vehicle: z.enum(VEHICLES).default("economy"),
});

router.post("/estimate", validate(estimateSchema), (req, res) => {
  const { pickup, drop, vehicle } = req.body;
  res.json(estimateFare(haversineKm(pickup, drop), vehicle));
});

const createSchema = estimateSchema.extend({
  paymentMethod: z.enum(["cash", "wallet", "card"]).default("cash"),
});

router.post("/", validate(createSchema), asyncHandler(async (req, res) => {
  const { pickup, drop, vehicle, paymentMethod } = req.body;
  const { fare, distanceKm } = estimateFare(haversineKm(pickup, drop), vehicle);
  const ride = await Ride.create({
    riderId: req.user.sub,
    pickup, drop, vehicle, paymentMethod, distanceKm, fare,
    status: "requested",
  });
  res.status(201).json({ ride });
}));

router.get("/", asyncHandler(async (req, res) => {
  const rides = await Ride.find({ riderId: req.user.sub }).sort({ createdAt: -1 }).limit(50);
  res.json({ rides });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const ride = await Ride.findById(req.params.id);
  if (!ride || (
    String(ride.riderId) !== req.user.sub &&
    (!ride.driverId || !await Driver.exists({ _id: ride.driverId, userId: req.user.sub }))
  )) {
    return res.status(404).json({ error: "Ride not found" });
  }

  if (["accepted", "arriving", "in_progress"].includes(ride.status)) {
    await ride.populate("driverId", "name plate vehicle rating location");
  } else {
    await ride.populate("driverId", "name plate vehicle rating");
  }
  res.json({ ride });
}));

router.post("/:id/accept", requireDriver, asyncHandler(async (req, res) => {
  const driver = await Driver.findOne({ userId: req.user.sub, online: true });
  if (!driver) return res.status(409).json({ error: "Go online to accept rides." });

  const requested = await Ride.findOne({
    _id: req.params.id,
    status: "requested",
    riderId: { $ne: req.user.sub },
    vehicle: driver.vehicle,
  });
  if (!requested || !canReachPickup(driver, requested.pickup)) {
    return res.status(409).json({ error: "This ride is no longer available." });
  }

  const ride = await Ride.findOneAndUpdate(
    { _id: requested._id, status: "requested", driverId: null },
    { driverId: driver._id, status: "accepted" },
    { new: true }
  );
  if (!ride) return res.status(409).json({ error: "This ride is no longer available." });
  res.json({ ride });
}));

router.patch("/:id/cancel", asyncHandler(async (req, res) => {
  const ride = await Ride.findOneAndUpdate(
    { _id: req.params.id, riderId: req.user.sub, status: { $in: ["requested", "accepted", "arriving"] } },
    { status: "cancelled" },
    { new: true }
  );
  if (!ride) return res.status(409).json({ error: "This ride cannot be cancelled." });
  res.json({ ride });
}));

export default router;
