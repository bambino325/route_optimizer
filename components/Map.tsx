
"use client";

import dynamic from "next/dynamic";
import type { CourierRoute } from "@/src/lib/algorithms/multiCourier";

interface MapProps {
  routes: CourierRoute[];
}

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
});

export default function Map({ routes }: MapProps) {
  return <LeafletMap routes={routes} />;
}
