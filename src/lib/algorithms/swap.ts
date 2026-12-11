import type { Location } from "@/src/data/mockData";
import type { CourierRoute } from "./multiCourier";
import {
  assertCostMatrix,
  createLocationIndexer,
  sumIndexedRouteCost,
} from "./routeCost";

export interface SwapOptimizationResult {
  routes: CourierRoute[];
  initialCost: number;
  optimizedCost: number;
  acceptedSwaps: number;
}

export function optimizeCourierSwaps(
  initialRoutes: CourierRoute[],
  locations: Location[],
  optimizationMatrix: number[][],
  distanceMatrix: number[][],
  maxIterations = 100
): SwapOptimizationResult {
  if (!Number.isInteger(maxIterations) || maxIterations < 0) {
    throw new Error("Number of iterations must be a non-negative integer.");
  }

  assertCostMatrix(optimizationMatrix, locations.length);
  assertCostMatrix(distanceMatrix, locations.length);

  // Work on matrix indexes; the original routes are not modified.
  const toIndex = createLocationIndexer(locations);
  const paths = initialRoutes.map((courier) => courier.route.map(toIndex));
  const cost = optimizationMatrix;

  const totalCost = () =>
    paths.reduce((sum, path) => sum + sumIndexedRouteCost(path, cost), 0);

  const initialCost = totalCost();

  const epsilon = 1e-9;
  let acceptedSwaps = 0;

  // Every iteration, we look for the best swap
  // between any two couriers that reduces the total cost.
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    let bestDelta = -epsilon;

    let bestSwap:
      | {
          firstCourier: number;
          firstPosition: number;
          secondCourier: number;
          secondPosition: number;
        }
      | null = null;

    // Check every pair of couriers for potential swaps.
    for (let firstCourier = 0; firstCourier < paths.length; firstCourier++) {
      const firstPath = paths[firstCourier];

      for (
        let secondCourier = firstCourier + 1;
        secondCourier < paths.length;
        secondCourier++
      ) {
        const secondPath = paths[secondCourier];

        // Skip the warehouse at the beginning and end of the route.
        for (let i = 1; i < firstPath.length - 1; i++) {
          const firstPrevious = firstPath[i - 1];
          const firstCurrent = firstPath[i];
          const firstNext = firstPath[i + 1];

          const firstCurrentCost =
            cost[firstPrevious][firstCurrent] + cost[firstCurrent][firstNext];

          for (let j = 1; j < secondPath.length - 1; j++) {
            const secondPrevious = secondPath[j - 1];
            const secondCurrent = secondPath[j];
            const secondNext = secondPath[j + 1];

            // Delta for the first route after swapping.
            const firstDelta =
              cost[firstPrevious][secondCurrent] +
              cost[secondCurrent][firstNext] -
              firstCurrentCost;

            // Delta for the second route after swapping.
            const secondDelta =
              cost[secondPrevious][firstCurrent] +
              cost[firstCurrent][secondNext] -
              cost[secondPrevious][secondCurrent] -
              cost[secondCurrent][secondNext];

            const totalDelta = firstDelta + secondDelta;

            // Save the swap with the greatest improvement.
            if (totalDelta < bestDelta) {
              bestDelta = totalDelta;

              bestSwap = {
                firstCourier,
                firstPosition: i,
                secondCourier,
                secondPosition: j,
              };
            }
          }
        }
      }
    }

    // No more improving swaps found.
    if (bestSwap === null) {
      break;
    }

    // Apply the best swap found.
    const firstPath = paths[bestSwap.firstCourier];
    const secondPath = paths[bestSwap.secondCourier];

    [firstPath[bestSwap.firstPosition], secondPath[bestSwap.secondPosition]] = [
      secondPath[bestSwap.secondPosition],
      firstPath[bestSwap.firstPosition],
    ];

    acceptedSwaps++;
  }

  // Update the deliveries and distances.
  const routes: CourierRoute[] = initialRoutes.map((courier, index) => {
    const route = paths[index].map((locationIndex) => locations[locationIndex]);

    return {
      ...courier,
      route,
      deliveries: route.slice(1, -1),
      totalDistance: sumIndexedRouteCost(paths[index], distanceMatrix),
    };
  });

  return {
    routes,
    initialCost,
    optimizedCost: totalCost(),
    acceptedSwaps,
  };
}
