import type { RoutingProvider } from "./types";

export const DEMO_MAX_LOCATION_COUNT = 51;
export const MAX_SCENARIO_LOCATION_COUNT = 500;

export function selectRoutingProvider(locationCount: number): RoutingProvider {
  if (!Number.isInteger(locationCount) || locationCount < 2) {
    throw new Error("A scenario must contain a warehouse and at least one delivery.");
  }

  if (locationCount > MAX_SCENARIO_LOCATION_COUNT) {
    throw new Error(`This app supports at most ${MAX_SCENARIO_LOCATION_COUNT} total locations.`);
  }

  return locationCount <= DEMO_MAX_LOCATION_COUNT ? "osrm-demo" : "osrm-local";
}
