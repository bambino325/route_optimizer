import type { Location } from "@/src/data/mockData";

/**
 * Calculates the estimated travel time along a given route.
 * The durations matrix contains times in seconds.
 */
export function calculateRouteDuration(
  route: Location[],
  locations: Location[],
  durations: number[][]
): number {
  let totalDuration = 0;

  for (let i = 0; i < route.length - 1; i++) {
    const fromIndex = locations.findIndex(
      (location) => location.id === route[i].id
    );

    const toIndex = locations.findIndex(
      (location) => location.id === route[i + 1].id
    );

    if (fromIndex === -1 || toIndex === -1) {
      throw new Error("Location from the route is not found in the matrix.");
    }

    totalDuration += durations[fromIndex][toIndex];
  }

  return totalDuration;
}
