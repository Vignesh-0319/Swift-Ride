import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, ApiError, readAuthToken, type Ride } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Radio, Navigation } from "lucide-react";

export const Route = createFileRoute("/driver")({ component: DriverDash });

function DriverDash() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [sharing, setSharing] = useState(false);
  const [online, setOnline] = useState(false);
  const [accepting, setAccepting] = useState<string>();
  const [listError, setListError] = useState<string>();
  const [pendingRides, setPendingRides] = useState<Ride[]>([]);
  const [myRides, setMyRides] = useState<Ride[]>([]);
  const locationQueue = useRef(Promise.resolve());
  const isDriver = user?.role === "driver";

  useEffect(() => {
    if (loading) return;
    if (!user) void navigate({ to: "/auth" });
    else if (!isDriver) void navigate({ to: "/book" });
  }, [user, isDriver, loading, navigate]);

  const refreshLists = useCallback(async (signal?: AbortSignal) => {
    try {
      const { pendingRides, rides } = await apiRequest<{ pendingRides: Ride[]; rides: Ride[] }>(
        "/drivers/rides", { signal }
      );
      if (signal?.aborted) return;
      setPendingRides(pendingRides);
      setMyRides(rides);
      setListError(undefined);
    } catch (error) {
      if (!signal?.aborted) setListError(error instanceof ApiError ? error.message : "Could not load rides.");
    }
  }, []);

  useEffect(() => {
    if (!isDriver) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await refreshLists(controller.signal);
      if (!controller.signal.aborted) timer = setTimeout(poll, 10_000);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isDriver, online, refreshLists]);

  useEffect(() => {
    if (!isDriver || !sharing) return;
    const token = readAuthToken();
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    let active = true;
    let updating = false;
    const watch = navigator.geolocation.watchPosition((position) => {
      if (!active || updating) return;
      updating = true;
      const { latitude, longitude, heading } = position.coords;
      locationQueue.current = locationQueue.current.then(async () => {
        if (!active) return;
        try {
          await apiRequest("/drivers/location", {
            method: "POST",
            headers,
            json: { lat: latitude, lng: longitude, heading: heading ?? undefined, online: true },
          });
          if (active) setOnline(true);
        } catch (error) {
          if (active) {
            toast.error(error instanceof ApiError ? error.message : "Could not share your location.");
            setSharing(false);
            setOnline(false);
          }
        } finally {
          updating = false;
        }
      });
    }, () => {
      if (!active) return;
      toast.error("Allow location access to go online.");
      setSharing(false);
      setOnline(false);
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 });

    return () => {
      active = false;
      navigator.geolocation.clearWatch(watch);
      locationQueue.current = locationQueue.current.then(async () => {
        try {
          await apiRequest<void>("/drivers/offline", { method: "PATCH", headers, keepalive: true });
        } catch {
          // The driver may already have signed out or lost their connection.
        }
      });
    };
  }, [isDriver, sharing]);

  const toggleSharing = (enabled: boolean) => {
    if (enabled && !navigator.geolocation) {
      toast.error("This browser cannot share your location.");
      return;
    }
    setSharing(enabled);
    if (!enabled) setOnline(false);
  };

  const accept = async (rideId: string) => {
    if (!online || accepting) return;
    setAccepting(rideId);
    try {
      await apiRequest(`/rides/${rideId}/accept`, { method: "POST" });
      toast.success("Ride accepted");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not accept the ride.");
    } finally {
      await refreshLists();
      setAccepting(undefined);
    }
  };

  if (!isDriver) return null;

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Driver dashboard</h1>
          <p className="text-sm text-muted-foreground">Go online to receive ride requests and broadcast your location.</p>
        </div>
        <Card className="flex items-center gap-4 border-border/50 bg-card/60 px-4 py-3">
          <Radio className={`h-5 w-5 ${online ? "text-success" : "text-muted-foreground"}`} />
          <div>
            <div className="font-semibold">{online ? "Online" : sharing ? "Getting location…" : "Offline"}</div>
            <div className="text-xs text-muted-foreground">{online ? "Sharing location" : "Keep this page open to share your location"}</div>
          </div>
          <Switch aria-label="Share driver location" checked={sharing} onCheckedChange={toggleSharing} />
        </Card>
      </div>

      {listError && <p role="status" className="mt-4 text-sm text-destructive">{listError}</p>}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Pending requests</h2>
          {!online || pendingRides.length === 0 ? (
            <Card className="border-dashed border-border/50 bg-card/30 p-8 text-center text-sm text-muted-foreground">
              No open requests right now.
            </Card>
          ) : (
            <div className="space-y-3">
              {pendingRides.map((r) => (
                <Card key={r._id} className="border-border/50 bg-card/60 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs uppercase text-primary">Pickup</div>
                      <div className="truncate text-sm">{r.pickup.address}</div>
                      <div className="mt-2 text-xs uppercase text-accent">Drop</div>
                      <div className="truncate text-sm">{r.drop.address}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-2xl font-bold text-primary">₹{r.fare}</div>
                      <div className="text-xs text-muted-foreground">{r.distanceKm.toFixed(1)} km · {r.vehicle.toUpperCase()}</div>
                    </div>
                  </div>
                  <Button size="sm" className="mt-3 w-full" disabled={!online || !!accepting} onClick={() => accept(r._id)}>
                    {accepting === r._id ? "Accepting…" : "Accept ride"}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Your rides</h2>
          {myRides.length === 0 ? (
            <Card className="border-dashed border-border/50 bg-card/30 p-8 text-center text-sm text-muted-foreground">
              You haven't accepted any rides yet.
            </Card>
          ) : (
            <div className="space-y-3">
              {myRides.map((r) => (
                <Link key={r._id} to="/ride/$id" params={{ id: r._id }}>
                  <Card className="border-border/50 bg-card/60 p-4 transition hover:border-primary/40">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <Badge variant="outline" className="mb-2">{r.status}</Badge>
                        <div className="truncate text-sm">{r.pickup.address}</div>
                        <div className="truncate text-xs text-muted-foreground">→ {r.drop.address}</div>
                      </div>
                      <Navigation className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
