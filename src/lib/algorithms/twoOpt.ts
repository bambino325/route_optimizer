import type { Location } from "@/src/data/mockData";
import { calculateDistance } from "./distance";

export interface TwoOptResult {
  route: Location[];
  initialDistance: number;
  totalDistance: number;
  improvements: number;
}

function getRouteDistance(
  route: Location[],
  distance: (a: Location, b: Location) => number
): number {
  let total = 0;

  for (let i = 0; i < route.length - 1; i++) {
    total += distance(route[i], route[i + 1]);
  }

  return total;
}

export function optimizeRouteTwoOpt(
  originalRoute: Location[],
  maxIterations = 100,
  distance: (a: Location, b: Location) => number = calculateDistance
): TwoOptResult {
  if (!Number.isInteger(maxIterations) || maxIterations < 0) {
    throw new Error("Broj iteracija mora biti nenegativan ceo broj.");
  }

  const route = [...originalRoute];
  const initialDistance = getRouteDistance(route, distance);
  const epsilon = 1e-9;
  let improvements = 0;

  // Potrebne su najmanje dve dostave za promenu njihovog redosleda.
  if (route.length < 4 || maxIterations === 0) {
    return {
      route,
      initialDistance,
      totalDistance: initialDistance,
      improvements,
    };
  }

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    let bestImprovement = epsilon;
    let bestStart = -1;
    let bestEnd = -1;

    // Prvi i poslednji element su skladište i ostaju fiksni.
    for (let i = 1; i < route.length - 2; i++) {
      for (let k = i + 1; k < route.length - 1; k++) {
          const oldDistance =
            distance(route[i - 1], route[i]) +
            distance(route[k], route[k + 1]);

          const newDistance =
            distance(route[i - 1], route[k]) +
            distance(route[i], route[k + 1]);

        const improvement = oldDistance - newDistance;

        if (improvement > bestImprovement) {
          bestImprovement = improvement;
          bestStart = i;
          bestEnd = k;
        }
      }
    }

    // Nema više zamena koje poboljšavaju rutu.
    if (bestStart === -1) {
      break;
    }

    // Obrni segment rute između izabranih pozicija.
    const reversedSegment = route
      .slice(bestStart, bestEnd + 1)
      .reverse();

    route.splice(
      bestStart,
      reversedSegment.length,
      ...reversedSegment
    );

    improvements++;
  }

  return {
    route,
    initialDistance,
    totalDistance: getRouteDistance(route, distance),
    improvements,
  };
}
