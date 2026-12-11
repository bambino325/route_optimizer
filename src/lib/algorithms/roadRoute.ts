import type { Location } from "@/src/data/mockData";

export type RoadRouteCoordinates = [number, number][];

export async function buildRoadRoute(
  route: Location[],
  scenarioLocationCount: number,
  signal?: AbortSignal
): Promise<RoadRouteCoordinates> {
  const response = await fetch("/api/routing/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scenarioLocationCount, route }),
    cache: "no-store",
    signal,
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
