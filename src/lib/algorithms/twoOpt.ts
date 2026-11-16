import type { Location } from "@/src/data/mockData";

export type OptimizationMetric = "distance" | "duration";

export interface TwoOptResult {
  courierId: number;
  deliveries: Location[];
  route: Location[];
  initialCost: number;
  totalCost: number;
  improvements: number;
}

export function optimizeRouteTwoOpt(
  route: Location[],
  courierId: number,
  costMatrix: number[][],
  locations: Location[],
  maxIterations = 100
): TwoOptResult {
  const getCost = (from: Location, to: Location): number => {
    const fromIndex = locations.findIndex(
      (location) => location.id === from.id
    );

    const toIndex = locations.findIndex(
      (location) => location.id === to.id
    );

    if (fromIndex === -1 || toIndex === -1) {
      throw new Error("Location is not found in the matrix.");
    }

    return costMatrix[fromIndex][toIndex];
  };

  const calculateRouteCost = (currentRoute: Location[]): number => {
    let total = 0;

    for (let i = 0; i < currentRoute.length - 1; i++) {
      total += getCost(currentRoute[i], currentRoute[i + 1]);
    }

    return total;
  };

  const initialCost = calculateRouteCost(route);

  let bestRoute = [...route];
  let bestCost = initialCost;
  let improvements = 0;

  let improved = true;
  let iterations = 0;

  while (improved && iterations < maxIterations) {
    improved = false;
    iterations++;

    for (let i = 1; i < bestRoute.length - 2; i++) {
      for (let j = i + 1; j < bestRoute.length - 1; j++) {
        const candidate = [
          ...bestRoute.slice(0, i),
          ...bestRoute.slice(i, j + 1).reverse(),
          ...bestRoute.slice(j + 1),
        ];

        const candidateCost = calculateRouteCost(candidate);

        if (candidateCost < bestCost) {
          bestRoute = candidate;
          bestCost = candidateCost;
          improvements++;
          improved = true;
        }
      }
    }
  }

  return {
    courierId,
    deliveries: bestRoute.filter(
      (location) => location.id !== route[0].id &&
        location.id !== route[route.length - 1].id
    ),
    route: bestRoute,
    initialCost: initialCost,
    totalCost: bestCost,
    improvements,
  };
}
