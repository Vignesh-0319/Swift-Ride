import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, type ComponentProps } from "react";

const RideMapClient = lazy(() => import("./RideMapClient").then(({ RideMap }) => ({ default: RideMap })));

export function RideMap(props: ComponentProps<typeof RideMapClient>) {
  const fallback = (
    <div style={{ height: props.height ?? 420 }} className="grid place-items-center bg-muted text-sm text-muted-foreground">
      Loading map…
    </div>
  );

  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <RideMapClient {...props} />
      </Suspense>
    </ClientOnly>
  );
}
