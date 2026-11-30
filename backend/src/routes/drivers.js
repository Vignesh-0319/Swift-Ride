import { Router } from "express";
import { z } from "zod";
import Driver from "../models/Driver.js";
import Ride from "../models/Ride.js";
import { asyncHandler } from "../middleware/error.js";
import { canReachPickup } from "../lib/geo.js";
import { requireAuth, requireDriver } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const nearbySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  vehicle: z.enum(["economy", "premium", "xl"]).optional(),
  radius: z.coerce.number().min(100).max(50000).default(5000),
});

router.get("/nearby", requireAuth, validate(nearbySchema, "query"), asyncHandler(async (req, res) => {
  const { lat, lng, vehicle, radius } = req.query;
  const q = {
    online: true,
    location: {
      $near: {
        $geometry: { type: "Point", coordinates: [lng, lat] },
        $maxDistance: radius,
      },
    },
  };
  if (vehicle) q.vehicle = vehicle;
  const drivers = await Driver.find(q).limit(20);
  res.json({ drivers });
}));

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).optional(),
  online: z.boolean().optional(),
});

router.post("/location", requireAuth, requireDriver, validate(locationSchema), asyncHandler(async (req, res) => {
  const { lat, lng, heading, online } = req.body;
  const update = {
    location: { type: "Point", coordinates: [lng, lat] },
    updatedAt: new Date(),
  };
  if (heading !== undefined) update.heading = heading;
  if (online !== undefined) update.online = online;
  const driver = await Driver.findOneAndUpdate(
    { userId: req.user.sub },
    { $set: update, $setOnInsert: { userId: req.user.sub } },
    { upsert: true, new: true }
  );
  res.json({ driver });
}));

router.patch("/offline", requireAuth, requireDriver, asyncHandler(async (req, res) => {
  await Driver.updateOne({ userId: req.user.sub }, { online: false });
  res.status(204).end();
}));

router.get("/rides", requireAuth, requireDriver, asyncHandler(async (req, res) => {
  const driver = await Driver.findOne({ userId: req.user.sub });
  if (!driver) return res.json({ pendingRides: [], rides: [] });

  const rides = await Ride.find({ driverId: driver._id }).sort({ createdAt: -1 }).limit(20);
  if (!driver.online) return res.json({ pendingRides: [], rides });

  const [, lat] = driver.location.coordinates;
  const candidates = await Ride.find({
    status: "requested",
    driverId: null,
    riderId: { $ne: req.user.sub },
    vehicle: driver.vehicle,
    "pickup.lat": { $gte: lat - 0.1, $lte: lat + 0.1 },
  }).sort({ createdAt: -1 }).limit(100);
  const pendingRides = candidates.filter((ride) => canReachPickup(driver, ride.pickup)).slice(0, 20);
  res.json({ pendingRides, rides });
}));

export default router;
