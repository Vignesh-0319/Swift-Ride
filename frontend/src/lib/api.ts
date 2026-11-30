import { API_URL } from "@/config";
import type { VehicleKey } from "./geo";

export type Point = { address: string; lat: number; lng: number };

export type FareEstimate = {
  fare: number;
  distanceKm: number;
  etaMinutes: number;
};

export type Ride = {
  _id: string;
  riderId: string;
  driverId: string | {
    name?: string;
    location?: { coordinates: [lng: number, lat: number] };
  } | null;
  pickup: Point;
  drop: Point;
  vehicle: VehicleKey;
  fare: number;
  distanceKm: number;
  status: "requested" | "accepted" | "arriving" | "in_progress" | "completed" | "cancelled";
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function readAuthToken() {
  return typeof window === "undefined" ? null : window.localStorage.getItem("token");
}

export async function apiRequest<T>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...init } = options;
  const headers = new Headers(init.headers);
  const token = readAuthToken();
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  if (json !== undefined) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      body: json === undefined ? init.body : JSON.stringify(json),
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, "Could not reach SwiftRide. Try again.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body?.error || "Something went wrong. Try again.");
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
