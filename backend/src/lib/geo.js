// Haversine distance in km
export function haversineKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

const TIERS = {
  economy: { base: 30, perKm: 12, eta: 4 },
  premium: { base: 60, perKm: 22, eta: 6 },
  xl:      { base: 80, perKm: 28, eta: 8 },
};

export function estimateFare(distanceKm, vehicle = "economy") {
  const t = TIERS[vehicle] || TIERS.economy;
  const minutes = Math.max(5, distanceKm * 2.2);
  const fare = Math.round(t.base + distanceKm * t.perKm);
  return {
    vehicle,
    distanceKm: Number(distanceKm.toFixed(2)),
    minutes: Math.round(minutes),
    fare,
    etaMinutes: t.eta,
  };
}

export const VEHICLES = Object.keys(TIERS);

export function canReachPickup(driver, pickup) {
  const [lng, lat] = driver.location.coordinates;
  return haversineKm({ lat, lng }, pickup) <= 10;
}
