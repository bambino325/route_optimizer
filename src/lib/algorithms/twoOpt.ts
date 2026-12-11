import type { Location } from "@/src/data/mockData";
import {
  assertCostMatrix,
  createLocationIndexer,
  sumIndexedRouteCost,
} from "./routeCost";

export type OptimizationMetric = "distance" | "duration";

export interface TwoOptResult {
  courierId: number;
  deliveries: Location[];
  route: Location[];
  initialCost: number;
  totalCost: number;
  improvements: number;
}

// Ignores "improvements" that are only floating-point noise.
const EPSILON = 1e-9;

export function optimizeRouteTwoOpt(
  route: Location[],
  courierId: number,
  costMatrix: number[][],
  locations: Location[],
  maxIterations = 100
): TwoOptResult {
  assertCostMatrix(costMatrix, locations.length);

  const path = route.map(createLocationIndexer(locations));
  const initialCost = sumIndexedRouteCost(path, costMatrix);

  // Cost of travelling path[0..k] forwards and backwards. Road matrices are
  // asymmetric, so reversing a segment also changes the cost inside it. These
  // prefix sums give that cost in O(1) instead of re-summing the route.
  const forward = new Array<number>(path.length).fill(0);
  const backward = new Array<number>(path.length).fill(0);

  const updatePrefixSums = (from: number) => {
    for (let k = Math.max(1, from); k < path.length; k++) {
      forward[k] = forward[k - 1] + costMatrix[path[k - 1]][path[k]];
      backward[k] = backward[k - 1] + costMatrix[path[k]][path[k - 1]];
    }
  };

  const reverseSegment = (start: number, end: number) => {
    for (let left = start, right = end; left < right; left++, right--) {
      [path[left], path[right]] = [path[right], path[left]];
    }
  };

  updatePrefixSums(1);

  let improvements = 0;
  let improved = true;
  let iterations = 0;

  while (improved && iterations < maxIterations) {
    improved = false;
    iterations++;

    for (let i = 1; i < path.length - 2; i++) {
      for (let j = i + 1; j < path.length - 1; j++) {
        const before = path[i - 1];
        const first = path[i];
        const last = path[j];
        const after = path[j + 1];

        const currentCost =
          costMatrix[before][first] +
          (forward[j] - forward[i]) +
          costMatrix[last][after];

        const reversedCost =
          costMatrix[before][last] +
          (backward[j] - backward[i]) +
          costMatrix[first][after];

        if (reversedCost < currentCost - EPSILON) {
          reverseSegment(i, j);
          updatePrefixSums(i);
          improvements++;
          improved = true;
        }
      }
    }
  }

  // The first and last stops never move, so the warehouse stays in place.
  const optimizedRoute = path.map((index) => locations[index]);

  return {
    courierId,
    deliveries: optimizedRoute.slice(1, -1),
    route: optimizedRoute,
    initialCost,
    totalCost: sumIndexedRouteCost(path, costMatrix),
    improvements,
  };
}
