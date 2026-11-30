import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, ApiError, type Ride } from "@/lib/api";
import { RideMap } from "@/components/RideMap";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Car, X } from "lucide-react";

export const Route = createFileRoute("/ride/$id")({
  component: RideDetail,
});

const STATUS_COLORS: Record<string, string> = {
  requested: "bg-warning/20 text-warning border-warning/30",
  accepted: "bg-primary/20 text-primary border-primary/30",
  arriving: "bg-primary/20 text-primary border-primary/30",
  in_progress: "bg-success/20 text-success border-success/30",
  completed: "bg-success/20 text-success border-success/30",
  cancelled: "bg-destructive/20 text-destructive border-destructive/30",
};

const STATUS_LABEL: Record<string, string> = {
  requested: "Searching for an available driver…",
  accepted: "Driver accepted the ride",
  arriving: "Driver is arriving",
  in_progress: "Trip in progress",
  completed: "Ride completed successfully",
  cancelled: "This ride was cancelled",
};

function RideDetail() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [result, setResult] = useState<{ id: string; ride?: Ride; error?: string }>();
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      void navigate({ to: "/auth" });
      return;
    }

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const { ride } = await apiRequest<{ ride: Ride }>(`/rides/${id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setResult({ id, ride });
        if (ride.status === "completed" || ride.status === "cancelled") return;
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof ApiError ? error.message : "Could not load the ride.";
        const mayRetry = !(error instanceof ApiError && [400, 401, 403, 404].includes(error.status));
        setResult((previous) => ({
          id,
          ride: mayRetry && previous?.id === id ? previous.ride : undefined,
          error: message,
        }));
        if (!mayRetry) return;
      }
      timer = setTimeout(refresh, 4000);
    };

    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, user, loading, navigate]);

  const cancel = async () => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const { ride } = await apiRequest<{ ride: Ride }>(`/rides/${id}/cancel`, { method: "PATCH" });
      setResult({ id, ride });
      toast.success("Ride cancelled");
      await navigate({ to: "/book" });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not cancel the ride.");
    } finally {
      setCancelling(false);
    }
  };

  const current = result?.id === id ? result : undefined;
  const ride = current?.ride;
  if (!user || !ride) {
    return (
      <main className="container mx-auto px-4 py-12 text-center text-muted-foreground" role="status">
        {current?.error || "Loading ride…"}
      </main>
    );
  }

  const driver = typeof ride.driverId === "object" ? ride.driverId : null;
  const coordinates = driver?.location?.coordinates;
  const driverLoc = coordinates?.length === 2 ? { lat: coordinates[1], lng: coordinates[0] } : null;
  const canCancel = user.id === ride.riderId && ["requested", "accepted", "arriving"].includes(ride.status);

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        
        {/* LEFT PANEL */}
        <Card className="p-6 border-border/50 bg-card/60 backdrop-blur">
          {current?.error && <p role="status" className="mb-3 text-sm text-muted-foreground">{current.error}</p>}
          <Badge className={STATUS_COLORS[ride.status] || "bg-secondary text-secondary-foreground"}>
            {STATUS_LABEL[ride.status] || "Processing"}
          </Badge>

          <h1 className="mt-3 text-2xl font-bold">
            Ride #{ride._id.slice(0, 6)}
          </h1>

          <div className="mt-6 space-y-3">
            <Row label="Pickup Address" value={ride.pickup.address} />
            <Row label="Drop Destination" value={ride.drop.address} />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            <Stat label="Distance" value={`${ride.distanceKm.toFixed(1)} km`} />
            <Stat label="Total Fare" value={`₹${ride.fare}`} highlight />
            <Stat label="Vehicle Option" value={ride.vehicle.toUpperCase()} />
          </div>

          {driver && ["accepted", "arriving", "in_progress"].includes(ride.status) && (
            <Card className="mt-6 p-4 border-primary/20 bg-primary/5">
              <div className="flex items-center gap-3">
                <Car className="h-5 w-5 text-primary animate-bounce" />
                <div className="flex-1">
                  <div className="font-semibold text-sm">{driver.name || "Driver assigned"}</div>
                  <div className="text-xs text-muted-foreground">{driverLoc ? "Driver location updates every few seconds" : "Waiting for driver location"}</div>
                </div>
              </div>
            </Card>
          )}

          {canCancel && (
            <Button className="mt-6 w-full" variant="destructive" disabled={cancelling} onClick={cancel}>
              <X className="mr-2 h-4 w-4" /> {cancelling ? "Cancelling…" : "Cancel ride request"}
            </Button>
          )}
        </Card>

        {/* MAP COMPONENT */}
        <div className="rounded-xl overflow-hidden border border-border/40 shadow-xl bg-card">
          <RideMap
            pickup={ride.pickup}
            drop={ride.drop}
            driver={driverLoc}
            height={620}
          />
        </div>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center text-sm py-1 border-b border-border/10">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium max-w-[240px] truncate">{value}</span>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="p-3 border border-border/40 rounded-lg bg-background/40">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      <div className={highlight ? "font-bold text-lg text-primary" : "font-semibold text-sm text-foreground"}>
        {value}
      </div>
    </div>
  );
}
