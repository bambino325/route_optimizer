import type { Location } from "@/src/data/mockData";
import type { CourierRoute } from "./multiCourier";

export interface SwapOptimizationResult {
  routes: CourierRoute[];
  initialCost: number;
  optimizedCost: number;
  acceptedSwaps: number;
}

function createCostLookup(
  locations: Location[],
  matrix: number[][]
) {
  const indexById = new Map<number, number>();

  locations.forEach((location, index) => {
    indexById.set(location.id, index);
  });

  return (from: Location, to: Location): number => {
    const fromIndex = indexById.get(from.id);
    const toIndex = indexById.get(to.id);

    if (fromIndex === undefined || toIndex === undefined) {
      throw new Error("Location is not found in the matrix.");
    }

    const value = matrix[fromIndex]?.[toIndex];

    if (value === undefined || !Number.isFinite(value)) {
      throw new Error("Invalid value in the cost matrix.");
    }

    return value;
  };
}

function calculateRouteCost(
  route: Location[],
  cost: (from: Location, to: Location) => number
): number {
  let total = 0;

  for (let i = 0; i < route.length - 1; i++) {
    total += cost(route[i], route[i + 1]);
  }

  return total;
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

  const cost = createCostLookup(locations, optimizationMatrix);
  const distance = createCostLookup(locations, distanceMatrix);

  // Do not modify the original routes.
  const routes = initialRoutes.map((courier) => ({
    ...courier,
    route: [...courier.route],
    deliveries: [...courier.deliveries],
  }));

  const initialCost = routes.reduce(
    (sum, courier) =>
      sum + calculateRouteCost(courier.route, cost),
    0
  );

  if (routes.length < 2) {
    return {
      routes,
      initialCost,
      optimizedCost: initialCost,
      acceptedSwaps: 0,
    };
  }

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
    for (
      let firstCourier = 0;
      firstCourier < routes.length;
      firstCourier++
    ) {
      for (
        let secondCourier = firstCourier + 1;
        secondCourier < routes.length;
        secondCourier++
      ) {
        const firstRoute = routes[firstCourier].route;
        const secondRoute = routes[secondCourier].route;

        // Skip the warehouse at the beginning and end of the route.
        for (
          let i = 1;
          i < firstRoute.length - 1;
          i++
        ) {
          const firstPrevious = firstRoute[i - 1];
          const firstCurrent = firstRoute[i];
          const firstNext = firstRoute[i + 1];

          for (
            let j = 1;
            j < secondRoute.length - 1;
            j++
          ) {
            const secondPrevious = secondRoute[j - 1];
            const secondCurrent = secondRoute[j];
            const secondNext = secondRoute[j + 1];

            // Delta for the first route after swapping.
            const firstDelta =
              cost(firstPrevious, secondCurrent) +
              cost(secondCurrent, firstNext) -
              cost(firstPrevious, firstCurrent) -
              cost(firstCurrent, firstNext);

            // Delta for the second route after swapping.
            const secondDelta =
              cost(secondPrevious, firstCurrent) +
              cost(firstCurrent, secondNext) -
              cost(secondPrevious, secondCurrent) -
              cost(secondCurrent, secondNext);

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
    const swap = bestSwap;

    const firstRoute = routes[swap.firstCourier].route;
    const secondRoute = routes[swap.secondCourier].route;

    const temp = firstRoute[swap.firstPosition];

    firstRoute[swap.firstPosition] =
      secondRoute[swap.secondPosition];

    secondRoute[swap.secondPosition] = temp;

    acceptedSwaps++;
  }

  // Update the deliveries and distances.
  const optimizedRoutes: CourierRoute[] = routes.map((courier) => ({
    ...courier,
    deliveries: courier.route.slice(1, -1),
    totalDistance: calculateRouteCost(courier.route, distance),
  }));

  const optimizedCost = optimizedRoutes.reduce(
    (sum, courier) =>
      sum + calculateRouteCost(courier.route, cost),
    0
  );

  return {
    routes: optimizedRoutes,
    initialCost,
    optimizedCost,
    acceptedSwaps,
  };
}
