import type { Location } from "@/src/data/mockData";
import { buildProviderMatrix } from "@/src/lib/routing/server";
import type { RoutingProvider } from "@/src/lib/routing/types";

export interface RoadDistanceMatrix {
  distances: number[][];
  durations: number[][];
}

export async function buildRoadDistanceMatrix(
  locations: Location[],
  provider: RoutingProvider
): Promise<RoadDistanceMatrix> {
  return buildProviderMatrix(locations, provider);
}
