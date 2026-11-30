import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight, MapPin, Zap, Shield, Database, Radio, Code2, Users, Car } from "lucide-react";
import { RideIntro } from "@/components/RideIntro";

export const Route = createFileRoute("/")({ component: Showcase });

function Showcase() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const book = (withMotion = false) => {
    void navigate({
      to: user ? "/book" : "/auth",
      viewTransition: withMotion ? { types: ["ride-departure"] } : false,
    });
  };

  return (
    <main>
      <RideIntro onBook={book} />

      {/* PROBLEM */}
      <section className="container mx-auto px-4 py-24">
        <div className="mx-auto max-w-4xl">
          <SectionTitle eyebrow="01 · Problem Statement" title="Scalable architecture for urban mobility" />
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="border-border/50 bg-card/50 p-6">
              <h3 className="text-lg font-semibold">The challenge</h3>
              <p className="mt-2 text-muted-foreground">
                Urban commuters need a frictionless way to book rides on demand, while drivers need fair,
                low-latency dispatch. Existing solutions are closed and opinionated.
              </p>
            </Card>
            <Card className="border-border/50 bg-card/50 p-6">
              <h3 className="text-lg font-semibold">Our scope</h3>
              <p className="mt-2 text-muted-foreground">
                A ride booking app rider booking, maps, transparent fare estimation, live driver tracking,
                role-based dashboards, and end-to-end realtime sync.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ARCHITECTURE */}
      <section id="architecture" className="border-y border-border/50 bg-card/20 py-24">
        <div className="container mx-auto px-4">
          <SectionTitle eyebrow="02 · System Architecture" title="End-to-end data flow" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: Code2, title: "Client Application", desc: "React + TanStack Router with Leaflet/OpenStreetMap rendering, optimistic UI updates, and route guards." },
              { icon: Radio, title: "Node.js Server Layer", desc: "Express.js REST APIs serve the latest driver coordinates at each time the ride page refreshes its data." },
              { icon: Database, title: "MongoDB Database", desc: "Flexible Document schemas tracking profiles, dynamic rides, and live coordinate indexes securely." },
            ].map((c) => (
              <Card key={c.title} className="border-border/50 bg-card/60 p-6">
                <c.icon className="h-8 w-8 text-primary" />
                <h3 className="mt-4 text-lg font-semibold">{c.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{c.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* DATABASE */}
      <section className="container mx-auto px-4 py-24">
        <SectionTitle eyebrow="03 · Database Collections" title="Three-model relational document structure" />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            { name: "profiles (users)", fields: ["_id (ObjectId)", "display_name", "role: rider|driver", "phone", "email"] },
            { name: "rides (bookings)", fields: ["pickup / drop locations", "distanceKm, fare", "vehicle, status", "riderId, driverId"] },
            { name: "drivers", fields: ["userId (Ref)", "coordinates: [lng, lat]", "heading", "updatedAt"] },
          ].map((t) => (
            <Card key={t.name} className="border-border/50 bg-card/50 p-6 font-mono text-sm">
              <div className="font-display text-lg font-bold text-primary">{t.name}</div>
              <ul className="mt-3 space-y-1 text-muted-foreground">
                {t.fields.map((f) => <li key={f}>· {f}</li>)}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      {/* AUTH */}
      <section className="border-y border-border/50 bg-card/20 py-24">
        <div className="container mx-auto px-4">
          <SectionTitle eyebrow="04 · Authentication & Security" title="Multi-layer security with Stateless JWT" />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: Shield, t: "JWT tokens", d: "Cryptographically signed Access tokens passed via Authorization headers to secure API endpoints." },
              { icon: Users, t: "Role-based control", d: "Rider and driver authorization boundaries enforced on individual Express route middlewares." },
              { icon: Zap, t: "Input validation", d: "Data sanitization, rate-limiting rules, and schema verification run before every write operation." },
            ].map((c) => (
              <Card key={c.t} className="border-border/50 bg-card/60 p-6">
                <c.icon className="h-7 w-7 text-primary" />
                <h3 className="mt-3 font-semibold">{c.t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{c.d}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* GEOSPATIAL */}
      <section className="container mx-auto px-4 py-24">
        <SectionTitle eyebrow="05 · Geospatial Matching" title="Location-based driver discovery" />
        <div className="mt-10 grid items-center gap-10 md:grid-cols-2">
          <div>
            <ul className="space-y-4">
              {[
                { i: MapPin, t: "OpenStreetMap + Nominatim", d: "Free, open geocoding for pickup/drop autocomplete lists." },
                { i: Radio, t: "Haversine formula calculation", d: "Real-time distance estimation using great-circle math algorithms." },
                { i: Car, t: "Live positioning streams", d: "Drivers broadcast current metrics directly through active socket listeners." },
              ].map((x) => (
                <li key={x.t} className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <x.i className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold">{x.t}</div>
                    <div className="text-sm text-muted-foreground">{x.d}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Card className="border-border/50 bg-card/50 p-6 shadow-[var(--shadow-card)]">
            <div className="font-mono text-xs text-muted-foreground">// fare estimation logic</div>
            <pre className="mt-2 overflow-x-auto rounded-md bg-background/60 p-4 text-xs leading-relaxed text-foreground">
{`const km = haversine(pickup, drop);
const fare = base + perKm * km;
// Economy: ₹30 + ₹12/km
// Premium: ₹60 + ₹22/km
// XL:      ₹80 + ₹28/km`}
            </pre>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-24">
        <Card className="border-border/50 p-12 text-center" style={{ background: "var(--gradient-card)" }}>
          <h2 className="text-3xl font-bold md:text-4xl">Experience the live booking flow</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Sign up as a rider to book a ride, or as a driver to broadcast your location and accept requests.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button size="lg" onClick={() => book()}>Launch demo <ArrowRight className="ml-2 h-4 w-4" /></Button>
          </div>
        </Card>
      </section>

      <footer className="border-t border-border/50 py-8 text-center text-sm text-muted-foreground">
        SwiftRide · Ride Booking Platform
      </footer>
    </main>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <div className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{eyebrow}</div>
      <h2 className="mt-3 text-3xl font-bold md:text-5xl">{title}</h2>
    </div>
  );
}
