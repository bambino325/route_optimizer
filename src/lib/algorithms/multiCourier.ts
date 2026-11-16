import type { Location } from "@/src/data/mockData";
import { calculateDistance } from "./distance";
import { buildDistanceMatrix } from "./distanceMatrix";
import { nearestNeighbor } from "./nearestNeighbor";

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
  const indexById = new Map<number, number>();

  provider.locations.forEach((location, index) => {
    indexById.set(location.id, index);
  });

  return (a: Location, b: Location): number => {
    const aIndex = indexById.get(a.id);
    const bIndex = indexById.get(b.id);

    if (aIndex === undefined || bIndex === undefined) {
      throw new Error(
        "Location not found in distance matrix."
      );
    }

    const distance = provider.distances[aIndex]?.[bIndex];

    if (distance === undefined || !Number.isFinite(distance)) {
      throw new Error(
        "Invalid value in distance matrix."
      );
    }

    return distance;
  };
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

  const indexById = new Map(
    locations.map((location, index) => [location.id, index] as const)
  );

  function getMatrixCost(
    matrix: number[][],
    from: Location,
    to: Location
  ): number {
    const fromIndex = indexById.get(from.id);
    const toIndex = indexById.get(to.id);

    if (fromIndex === undefined || toIndex === undefined) {
      throw new Error("Location not found in matrix.");
    }

    const value = matrix[fromIndex]?.[toIndex];

    if (value === undefined || !Number.isFinite(value)) {
      throw new Error("Invalid value in cost matrix.");
    }

    return value;
  }

  function routeCost(route: Location[], matrix: number[][]): number {
    let total = 0;

    for (let i = 0; i < route.length - 1; i++) {
      total += getMatrixCost(matrix, route[i], route[i + 1]);
    }

    return total;
  }

  const routes = initialRoutes.map((courier) => ({
    ...courier,
    route: [...courier.route],
    deliveries: [...courier.deliveries],
  }));

  const initialCost = routes.reduce(
    (sum, courier) =>
      sum + routeCost(courier.route, optimizationMatrix),
    0
  );

  const totalDeliveries = routes.reduce(
    (sum, courier) => sum + courier.route.length - 2,
    0
  );

  if (totalDeliveries === 0 || routes.length === 1) {
    return {
      routes: routes.map((courier) => ({
        ...courier,
        totalDistance: routeCost(courier.route, distanceMatrix),
      })),
      initialCost,
      optimizedCost: initialCost,
      acceptedMoves: 0,
    };
  }

  const maxDeliveriesPerCourier = Math.ceil(
    totalDeliveries / routes.length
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

    for (let sourceIndex = 0; sourceIndex < routes.length; sourceIndex++) {
      const sourceRoute = routes[sourceIndex].route;

      for (
        let deliveryIndex = 1;
        deliveryIndex < sourceRoute.length - 1;
        deliveryIndex++
      ) {
        const delivery = sourceRoute[deliveryIndex];
        const previous = sourceRoute[deliveryIndex - 1];
        const next = sourceRoute[deliveryIndex + 1];

        const removalDelta =
          getMatrixCost(optimizationMatrix, previous, next) -
          getMatrixCost(optimizationMatrix, previous, delivery) -
          getMatrixCost(optimizationMatrix, delivery, next);

        for (let targetIndex = 0; targetIndex < routes.length; targetIndex++) {
          if (targetIndex === sourceIndex) continue;

          const targetRoute = routes[targetIndex].route;
          const targetDeliveryCount = targetRoute.length - 2;

          if (targetDeliveryCount >= maxDeliveriesPerCourier) {
            continue;
          }

          for (
            let insertAfterIndex = 0;
            insertAfterIndex < targetRoute.length - 1;
            insertAfterIndex++
          ) {
            const before = targetRoute[insertAfterIndex];
            const after = targetRoute[insertAfterIndex + 1];

            const insertionDelta =
              getMatrixCost(optimizationMatrix, before, delivery) +
              getMatrixCost(optimizationMatrix, delivery, after) -
              getMatrixCost(optimizationMatrix, before, after);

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

    const move = bestMove;

    const [delivery] = routes[move.sourceIndex].route.splice(
      move.deliveryIndex,
      1
    );

    routes[move.targetIndex].route.splice(
      move.insertAfterIndex + 1,
      0,
      delivery
    );

    acceptedMoves++;
  }

  const optimizedRoutes: CourierRoute[] = routes.map((courier) => ({
    ...courier,
    deliveries: courier.route.slice(1, -1),
    totalDistance: routeCost(courier.route, distanceMatrix),
  }));

  const optimizedCost = optimizedRoutes.reduce(
    (sum, courier) =>
      sum + routeCost(courier.route, optimizationMatrix),
    0
  );

  return {
    routes: optimizedRoutes,
    initialCost,
    optimizedCost,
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