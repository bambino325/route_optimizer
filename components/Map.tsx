"use client";

import dynamic from "next/dynamic";
import type { CourierRoute } from "@/src/lib/algorithms/multiCourier";

type RoadMapRoute = {
  courierId: number;
  coordinates: [number, number][];
};

interface MapProps {
  routes: CourierRoute[];
  roadRoutes: RoadMapRoute[];
}

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
});

export default function Map({ routes, roadRoutes }: MapProps) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <LeafletMap routes={routes} roadRoutes={roadRoutes} />
    </div>
  );
}
