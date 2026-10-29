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
        "Lokacija nije pronađena u matrici udaljenosti."
      );
    }

    const distance = provider.distances[aIndex]?.[bIndex];

    if (distance === undefined || !Number.isFinite(distance)) {
      throw new Error(
        "Neispravna vrednost u matrici udaljenosti."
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
  initialDistance: number;
  optimizedDistance: number;
  acceptedMoves: number;
}

export function optimizeCourierAssignments(
  warehouse: Location,
  deliveries: Location[],
  courierCount: number,
  maxIterations = 100,
  provider?: DistanceProvider
): AssignmentOptimizationResult {
  validateCourierCount(courierCount);

  if (!Number.isInteger(maxIterations) || maxIterations < 0) {
    throw new Error("Broj iteracija mora biti nenegativan ceo broj.");
  }

  // 1. Početno rešenje dobijamo geografskom raspodelom.
  const initialRoutes = optimizeMultipleCouriersGeographically(
    warehouse,
    deliveries,
    courierCount,
    provider
  );

  // Kopiramo rute da ne menjamo početno rešenje.
  const routes = initialRoutes.map((courier) => ({
    ...courier,
    route: [...courier.route],
    deliveries: [...courier.deliveries],
  }));

  const initialDistance = initialRoutes.reduce(
    (sum, courier) => sum + courier.totalDistance,
    0
  );

  if (deliveries.length === 0 || courierCount === 1) {
    return {
      routes,
      initialDistance,
      optimizedDistance: initialDistance,
      acceptedMoves: 0,
    };
  }

  // 2. Matricu udaljenosti računamo samo jednom.
const allLocations = [warehouse, ...deliveries];

const distance = provider
  ? createDistanceLookup(provider)
  : createDistanceLookup({
      locations: allLocations,
      distances: buildDistanceMatrix(allLocations),
    });

  function routeDistance(route: Location[]): number {
    let total = 0;

    for (let i = 0; i < route.length - 1; i++) {
      total += distance(route[i], route[i + 1]);
    }

    return total;
  }

  // Zadržavamo ograničenje iz početne raspodele.
  const maxDeliveriesPerCourier = Math.ceil(
    deliveries.length / courierCount
  );

  let acceptedMoves = 0;
  const epsilon = 1e-9;

  // 3. U svakoj iteraciji tražimo najbolje pojedinačno premeštanje.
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

      // Prva i poslednja lokacija su magacin.
      for (
        let deliveryIndex = 1;
        deliveryIndex < sourceRoute.length - 1;
        deliveryIndex++
      ) {
        const delivery = sourceRoute[deliveryIndex];

        const previous = sourceRoute[deliveryIndex - 1];
        const next = sourceRoute[deliveryIndex + 1];

        // Promena udaljenosti kada uklonimo dostavu iz izvorne rute.
        const removalDelta =
          distance(previous, next) -
          distance(previous, delivery) -
          distance(delivery, next);

        for (let targetIndex = 0; targetIndex < routes.length; targetIndex++) {
          if (targetIndex === sourceIndex) continue;

          const targetRoute = routes[targetIndex].route;
          const targetDeliveryCount = targetRoute.length - 2;

          // Ne dozvoljavamo da odredišni kurir prekorači kapacitet.
          if (targetDeliveryCount >= maxDeliveriesPerCourier) {
            continue;
          }

          // Isprobavamo svaku poziciju između dve uzastopne lokacije.
          for (
            let insertAfterIndex = 0;
            insertAfterIndex < targetRoute.length - 1;
            insertAfterIndex++
          ) {
            const before = targetRoute[insertAfterIndex];
            const after = targetRoute[insertAfterIndex + 1];

            // Promena udaljenosti pri ubacivanju u odredišnu rutu.
            const insertionDelta =
              distance(before, delivery) +
              distance(delivery, after) -
              distance(before, after);

            const delta = removalDelta + insertionDelta;

            // Pamtimo premeštanje koje daje najveće smanjenje.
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

    // Nema premeštanja koje smanjuje kilometražu.
    if (bestMove === null) {
      break;
    }

    // 4. Primeni najbolje premeštanje.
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

  // 5. Ažuriramo listu dostava i kilometražu za svakog kurira.
  const optimizedRoutes: CourierRoute[] = routes.map((courier) => ({
    ...courier,
    deliveries: courier.route.slice(1, -1),
    totalDistance: routeDistance(courier.route),
  }));

  const optimizedDistance = optimizedRoutes.reduce(
    (sum, courier) => sum + courier.totalDistance,
    0
  );

  return {
    routes: optimizedRoutes,
    initialDistance,
    optimizedDistance,
    acceptedMoves,
  };
}


// STARI ALGORITAM: raspodela približno jednakog broja dostava.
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

  // 1. Biramo geografski udaljene početne tačke.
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

  // Svaki kurir dobija jednu početnu dostavu.
  const assignments: Location[][] = Array.from(
    { length: courierCount },
    (_, index) => (index < seeds.length ? [seeds[index]] : [])
  );

  // 2. Prvo obrađujemo dostave koje su najudaljenije
  // od svoje najbliže početne tačke.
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

  // 3. Dodeljujemo dostavu najbližem kuriru
  // koji još ima slobodan kapacitet.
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
        "Nije pronađen kurir sa slobodnim kapacitetom."
      );
    }

    assignments[candidateCouriers[0].index].push(delivery);
  }

  // 4. Optimizujemo redosled obilaska koristeći
  // istu vrstu udaljenosti kao i pri raspodeli.
  return buildCourierRoutes(
    warehouse,
    assignments,
    provider
  );
}

function validateCourierCount(courierCount: number): void {
  if (!Number.isInteger(courierCount) || courierCount < 1) {
    throw new Error("Broj kurira mora biti pozitivan ceo broj.");
  }
}