export const VEHICLES = {
  economy: { label: "Economy", seats: 4 },
  premium: { label: "Premium", seats: 4 },
  xl: { label: "XL", seats: 6 },
} as const;

export type VehicleKey = keyof typeof VEHICLES;

// OSM Nominatim free geocoding
export async function searchPlaces(query: string, signal: AbortSignal): Promise<Array<{ display_name: string; lat: number; lng: number }>> {
  if (!query || query.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query.trim())}&limit=5`;
  const res = await fetch(url, { signal, headers: { "Accept-Language": "en" } });
  if (!res.ok) return [];
  const data = await res.json();
  return data.map((d: any) => ({ display_name: d.display_name, lat: parseFloat(d.lat), lng: parseFloat(d.lon) }));
}
