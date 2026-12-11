import type { Location } from "@/src/data/mockData";

/**
 * Returns a function that maps a location to its row/column in the matrix.
 * Matrix rows and columns follow the order of `locations`.
 */
export function createLocationIndexer(
  locations: Location[]
): (location: Location) => number {
  const indexById = new Map(
    locations.map((location, index) => [location.id, index] as const)
  );

  return (location) => {
    const index = indexById.get(location.id);

    if (index === undefined) {
      throw new Error("Location is not found in the matrix.");
    }

    return index;
  };
}

/** Validates the matrix once, so the optimization loops can read it directly. */
export function assertCostMatrix(matrix: number[][], size: number): void {
  const isValid =
    matrix.length === size &&
    matrix.every((row) => row.length === size && row.every(Number.isFinite));

  if (!isValid) {
    throw new Error("Invalid value in the cost matrix.");
  }
}

/** Sums the cost of a route given as matrix indexes. */
export function sumIndexedRouteCost(route: number[], matrix: number[][]): number {
  let total = 0;

  for (let i = 0; i < route.length - 1; i++) {
    total += matrix[route[i]][route[i + 1]];
  }

  return total;
}

/** Sums the cost of a route, in the unit of the matrix (km or seconds). */
export function calculateRouteCost(
  route: Location[],
  locations: Location[],
  matrix: number[][]
): number {
  return sumIndexedRouteCost(route.map(createLocationIndexer(locations)), matrix);
}
