import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, ApiError, type FareEstimate, type Point, type Ride } from "@/lib/api";
import { RideMap } from "@/components/RideMap";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  searchPlaces,
  VEHICLES,
  type VehicleKey,
} from "@/lib/geo";
import { toast } from "sonner";
import { MapPin, Search, Clock, Users } from "lucide-react";

export const Route = createFileRoute("/book")({ component: BookPage });

type Place = { display_name: string; lat: number; lng: number };

const vehicles = Object.keys(VEHICLES) as VehicleKey[];

function toPoint({ display_name, lat, lng }: Place): Point {
  return { address: display_name, lat, lng };
}

function usePlaceOptions(query: string, selected: Place | null) {
  const [results, setResults] = useState<{ query: string; places: Place[] }>();
  useEffect(() => {
    if (query.trim().length < 3 || selected?.display_name === query) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      searchPlaces(query, controller.signal)
        .then((places) => setResults({ query, places }))
        .catch(() => {
          if (!controller.signal.aborted) setResults({ query, places: [] });
        });
    }, 350);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, selected]);
  return selected || results?.query !== query ? [] : results.places;
}

function BookPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [pickupQ, setPickupQ] = useState("");
  const [dropQ, setDropQ] = useState("");
  const [pickup, setPickup] = useState<Place | null>(null);
  const [drop, setDrop] = useState<Place | null>(null);
  const [vehicle, setVehicle] = useState<VehicleKey>("economy");
  const [submitting, setSubmitting] = useState(false);
  const pickupOpts = usePlaceOptions(pickupQ, pickup);
  const dropOpts = usePlaceOptions(dropQ, drop);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResult, setQuoteResult] = useState<{
    pickup: Place;
    drop: Place;
    attempt: number;
    estimates: Partial<Record<VehicleKey, FareEstimate>>;
    error?: string;
  }>();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user || !pickup || !drop) return;
    const controller = new AbortController();
    const points = { pickup: toPoint(pickup), drop: toPoint(drop) };
    Promise.all(vehicles.map(async (vehicle) => {
      const estimate = await apiRequest<FareEstimate>("/rides/estimate", {
        method: "POST",
        json: { ...points, vehicle },
        signal: controller.signal,
      });
      return [vehicle, estimate] as const;
    })).then((entries) => {
      if (!controller.signal.aborted) {
        setQuoteResult({ pickup, drop, attempt: quoteAttempt, estimates: Object.fromEntries(entries) });
      }
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setQuoteResult({
          pickup, drop, attempt: quoteAttempt, estimates: {},
          error: error instanceof ApiError ? error.message : "Could not load fares.",
        });
      }
    });
    return () => controller.abort();
  }, [user, pickup, drop, quoteAttempt]);

  const quotes = quoteResult?.pickup === pickup && quoteResult.drop === drop &&
    quoteResult.attempt === quoteAttempt ? quoteResult : undefined;
  const quote = quotes?.estimates[vehicle];

  const requestRide = async () => {
    if (!user || !pickup || !drop || !quote || submitting) return;
    setSubmitting(true);
    try {
      const { ride } = await apiRequest<{ ride: Ride }>("/rides", {
        method: "POST",
        json: { pickup: toPoint(pickup), drop: toPoint(drop), vehicle },
      });
      toast.success("Ride requested. Looking for a nearby driver.");
      await navigate({ to: "/ride/$id", params: { id: ride._id } });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not request a ride.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        
        {/* LEFT PANEL */}
        <Card className="border-border/50 bg-card/60 p-6 backdrop-blur">
          <h1 className="font-display text-2xl font-bold">Book a ride</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter pickup and drop, choose vehicle, confirm.
          </p>

          {/* LOCATION INPUTS */}
          <div className="mt-6 space-y-4">
            <PlaceField
              label="Pickup"
              value={pickupQ}
              onChange={(v) => {
                setPickupQ(v);
                setPickup(null);
              }}
              options={pickupOpts}
              onSelect={(p) => {
                setPickup(p);
                setPickupQ(p.display_name);
              }}
            />

            <PlaceField
              label="Drop"
              value={dropQ}
              onChange={(v) => {
                setDropQ(v);
                setDrop(null);
              }}
              options={dropOpts}
              onSelect={(p) => {
                setDrop(p);
                setDropQ(p.display_name);
              }}
            />
          </div>

          {/* VEHICLE SELECTION */}
          <div className="mt-6">
            <Label>Choose vehicle</Label>
            <div className="mt-2 grid gap-2">
              {vehicles.map((k) => {
                const r = VEHICLES[k];
                const estimate = quotes?.estimates[k];

                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setVehicle(k)}
                    className={`flex items-center justify-between rounded-lg border p-3 transition ${
                      vehicle === k
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border bg-background/40 hover:bg-background/70"
                    }`}
                  >
                    <div className="text-left">
                      <div className="font-semibold text-sm">{r.label}</div>
                      <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                        {estimate && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {estimate.etaMinutes} min
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" /> {r.seats}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-bold text-sm text-foreground">
                        {estimate ? `₹${estimate.fare}` : "—"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FARE METRICS SUMMARY */}
          {quote && (
            <div className="mt-6 rounded-lg border border-border/40 bg-background/20 p-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Distance</span>
                <span className="font-medium text-foreground">{quote.distanceKm.toFixed(1)} km</span>
              </div>
              <div className="mt-1 flex justify-between items-center">
                <span className="text-muted-foreground text-sm">Estimated fare</span>
                <span className="text-xl font-bold text-primary">
                  ₹{quote.fare}
                </span>
              </div>
            </div>
          )}

          {pickup && drop && !quotes && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">Getting a fare estimate…</p>
          )}
          {quotes?.error && (
            <div className="mt-4 flex items-center gap-2">
              <p role="alert" className="text-sm text-destructive">{quotes.error}</p>
              <Button size="sm" variant="outline" onClick={() => setQuoteAttempt((attempt) => attempt + 1)}>
                Retry
              </Button>
            </div>
          )}
          <Button
            className="mt-6 w-full font-medium"
            disabled={!quote || submitting}
            onClick={requestRide}
          >
            {submitting ? "Requesting dispatch..." : "Confirm ride booking"}
          </Button>
        </Card>

        {/* GEOSPATIAL RENDER CANVAS */}
        <div className="rounded-xl overflow-hidden border border-border/40 bg-card shadow-lg">
          <RideMap pickup={pickup} drop={drop} height={620} />
        </div>
      </div>
    </main>
  );
}

function PlaceField({
  label,
  value,
  onChange,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Place[];
  onSelect: (p: Place) => void;
}) {
  return (
    <div className="relative">
      <Label className="text-xs font-medium text-muted-foreground">{label} Location</Label>

      <div className="relative mt-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pl-9 text-sm"
          placeholder={`Enter ${label.toLowerCase()} landmarks...`}
        />
      </div>

      {options.length > 0 && (
        <div className="absolute z-30 mt-1 w-full bg-popover/95 backdrop-blur-md border border-border/60 rounded-md shadow-xl max-h-60 overflow-auto">
          {options.map((o, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(o)}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-accent/40 border-b border-border/10 last:border-0"
            >
              <MapPin className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span className="truncate text-foreground/90">{o.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
