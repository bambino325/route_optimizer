import type { Location } from "@/src/data/mockData";
import { calculateDistance } from "./distance";
import { nearestNeighbor } from "./nearestNeighbor";
import {
  assertCostMatrix,
  createLocationIndexer,
  sumIndexedRouteCost,
} from "./routeCost";

export interface CourierRoute {
  courierId: number;
  deliveries: Location[];
  route: Location[];
  totalDistance: number;
}

export interface DistanceProvider {
  locations: Location[];
  distances: number[][];
}

function createDistanceLookup(provider: DistanceProvider) {
  assertCostMatrix(provider.distances, provider.locations.length);

  const toIndex = createLocationIndexer(provider.locations);

  return (a: Location, b: Location): number =>
    provider.distances[toIndex(a)][toIndex(b)];
}

function buildCourierRoutes(
  warehouse: Location,
  assignments: Location[][],
  provider?: DistanceProvider
): CourierRoute[] {
  const distance = provider
    ? createDistanceLookup(provider)
    : calculateDistance;

  return assignments.map((courierDeliveries, index) => {
    const locations = [warehouse, ...courierDeliveries];

    const matrix = locations.map((from) =>
      locations.map((to) => distance(from, to))
    );

    const result = nearestNeighbor(locations, matrix);

    return {
      courierId: index + 1,
      deliveries: courierDeliveries,
      route: result.route,
      totalDistance: result.totalDistance,
    };
  });
}



export interface AssignmentOptimizationResult {
  routes: CourierRoute[];
  initialCost: number;
  optimizedCost: number;
  acceptedMoves: number;
}

/**
 * Delivery count range that Relocate must respect for every courier. A strict
 * even split leaves every courier full whenever deliveries divide evenly, which
 * makes any move impossible, so each courier may deviate from the even share by
 * about 10% (at least one delivery). The lower limit prevents a shorter total
 * distance from being reached by leaving a courier without work.
 */
export function getDeliveryLimits(
  deliveryCount: number,
  courierCount: number
): { min: number; max: number } {
  // Integer arithmetic avoids rounding errors such as 1.1 * 20 > 22.
  return {
    min: Math.max(
      1,
      Math.min(
        Math.floor(deliveryCount / courierCount) - 1,
        Math.floor((deliveryCount * 9) / (courierCount * 10))
      )
    ),
    max: Math.max(
      Math.ceil(deliveryCount / courierCount) + 1,
      Math.ceil((deliveryCount * 11) / (courierCount * 10))
    ),
  };
}

export function optimizeCourierAssignments(
  initialRoutes: CourierRoute[],
  locations: Location[],
  optimizationMatrix: number[][],
  distanceMatrix: number[][],
  maxIterations = 100
): AssignmentOptimizationResult {
  if (!Number.isInteger(maxIterations) || maxIterations < 0) {
    throw new Error("Number of iterations must be a non-negative integer.");
  }

  if (initialRoutes.length === 0) {
    return {
      routes: [],
      initialCost: 0,
      optimizedCost: 0,
      acceptedMoves: 0,
    };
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

  const limits = getDeliveryLimits(
    paths.reduce((sum, path) => sum + path.length - 2, 0),
    paths.length
  );

  let acceptedMoves = 0;
  const epsilon = 1e-9;

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    let bestDelta = -epsilon;

    let bestMove:
      | {
          sourceIndex: number;
          deliveryIndex: number;
          targetIndex: number;
          insertAfterIndex: number;
        }
      | null = null;

    for (let sourceIndex = 0; sourceIndex < paths.length; sourceIndex++) {
      const sourcePath = paths[sourceIndex];

      if (sourcePath.length - 2 <= limits.min) continue;

      for (
        let deliveryIndex = 1;
        deliveryIndex < sourcePath.length - 1;
        deliveryIndex++
      ) {
        const delivery = sourcePath[deliveryIndex];
        const costFromDelivery = cost[delivery];
        const previous = sourcePath[deliveryIndex - 1];
        const next = sourcePath[deliveryIndex + 1];

        const removalDelta =
          cost[previous][next] - cost[previous][delivery] - cost[delivery][next];

        for (let targetIndex = 0; targetIndex < paths.length; targetIndex++) {
          if (targetIndex === sourceIndex) continue;

          const targetPath = paths[targetIndex];

          if (targetPath.length - 2 >= limits.max) {
            continue;
          }

          let before = targetPath[0];

          for (
            let insertAfterIndex = 0;
            insertAfterIndex < targetPath.length - 1;
            insertAfterIndex++
          ) {
            const after = targetPath[insertAfterIndex + 1];
            const costFromBefore = cost[before];

            const insertionDelta =
              costFromBefore[delivery] +
              costFromDelivery[after] -
              costFromBefore[after];

            before = after;

            const delta = removalDelta + insertionDelta;

            if (delta < bestDelta) {
              bestDelta = delta;

              bestMove = {
                sourceIndex,
                deliveryIndex,
                targetIndex,
                insertAfterIndex,
              };
            }
          }
        }
      }
    }

    if (bestMove === null) {
      break;
    }

    const [delivery] = paths[bestMove.sourceIndex].splice(
      bestMove.deliveryIndex,
      1
    );

    paths[bestMove.targetIndex].splice(
      bestMove.insertAfterIndex + 1,
      0,
      delivery
    );

    acceptedMoves++;
  }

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
    acceptedMoves,
  };
}

// OLD Algorithm: Simple round-robin assignment without optimization
export function optimizeMultipleCouriers(
  warehouse: Location,
  deliveries: Location[],
  courierCount: number,
  provider?: DistanceProvider
): CourierRoute[] {
  validateCourierCount(courierCount);

  const assignments: Location[][] = Array.from(
    { length: courierCount },
    () => []
  );

  for (const delivery of deliveries) {
    let selectedCourier = 0;

    for (let i = 1; i < courierCount; i++) {
      if (
        assignments[i].length <
        assignments[selectedCourier].length
      ) {
        selectedCourier = i;
      }
    }

    assignments[selectedCourier].push(delivery);
  }
  return buildCourierRoutes(warehouse, assignments, provider);
}


export function optimizeMultipleCouriersGeographically(
  warehouse: Location,
  deliveries: Location[],
  courierCount: number,
  provider?: DistanceProvider
): CourierRoute[] {
  validateCourierCount(courierCount);

  const distance = provider
    ? createDistanceLookup(provider)
    : calculateDistance;

  if (deliveries.length === 0) {
    return buildCourierRoutes(
      warehouse,
      Array.from({ length: courierCount }, () => []),
      provider
    );
  }

  const clusterCount = Math.min(courierCount, deliveries.length);

  const maxDeliveriesPerCourier = Math.ceil(
    deliveries.length / courierCount
  );

  // 1. Choose initial "seed" deliveries for each courier using a farthest-point strategy.
  const seeds: Location[] = [deliveries[0]];
  const selectedIds = new Set<number>([deliveries[0].id]);

  while (seeds.length < clusterCount) {
    let farthestDelivery: Location | null = null;
    let greatestMinDistance = -1;

    for (const delivery of deliveries) {
      if (selectedIds.has(delivery.id)) continue;

      const minDistance = Math.min(
        ...seeds.map((seed) => distance(delivery, seed))
      );

      if (minDistance > greatestMinDistance) {
        greatestMinDistance = minDistance;
        farthestDelivery = delivery;
      }
    }

    if (!farthestDelivery) break;

    seeds.push(farthestDelivery);
    selectedIds.add(farthestDelivery.id);
  }

  // Every courier starts with one of the seed deliveries.
  const assignments: Location[][] = Array.from(
    { length: courierCount },
    (_, index) => (index < seeds.length ? [seeds[index]] : [])
  );

  // 2. Find remaining deliveries and sort them by 
  //    distance to the nearest seed, descending.
  const remainingDeliveries = deliveries
    .filter((delivery) => !selectedIds.has(delivery.id))
    .sort((a, b) => {
      const distanceA = Math.min(
        ...seeds.map((seed) => distance(a, seed))
      );

      const distanceB = Math.min(
        ...seeds.map((seed) => distance(b, seed))
      );

      return distanceB - distanceA;
    });

  // 3. Assign each remaining delivery to the nearest courier 
  // that has not exceeded the maximum number of deliveries.
  for (const delivery of remainingDeliveries) {
    const candidateCouriers = assignments
      .map((assignedDeliveries, index) => ({
        index,
        distance: distance(
          delivery,
          seeds[index] ?? warehouse
        ),
        count: assignedDeliveries.length,
      }))
      .filter(
        (courier) =>
          courier.count < maxDeliveriesPerCourier
      )
      .sort((a, b) => a.distance - b.distance);

    if (candidateCouriers.length === 0) {
      throw new Error(
        "No courier with available capacity found."
      );
    }

    assignments[candidateCouriers[0].index].push(delivery);
  }

  // 4. Optionally, you could optimize each courier's route 
  //    using the nearest neighbor heuristic or another routing algorithm.
  return buildCourierRoutes(
    warehouse,
    assignments,
    provider
  );
}

function validateCourierCount(courierCount: number): void {
  if (!Number.isInteger(courierCount) || courierCount < 1) {
    throw new Error("Number of couriers must be a positive integer.");
  }
}