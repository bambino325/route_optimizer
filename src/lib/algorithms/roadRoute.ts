import type { Location } from "@/src/data/mockData";
import type { RoutingProvider } from "@/src/lib/routing/types";

export type RoadRouteCoordinates = [number, number][];

export async function buildRoadRoute(
  route: Location[],
  provider: RoutingProvider
): Promise<RoadRouteCoordinates> {
  const response = await fetch("/api/routing/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider, route }),
    cache: "no-store",
  });

  const data = (await response.json()) as {
    coordinates?: RoadRouteCoordinates;
    error?: string;
  };

  if (!response.ok || !data.coordinates) {
    throw new Error(data.error ?? `Route request failed (HTTP ${response.status}).`);
  }

  return data.coordinates;
}
