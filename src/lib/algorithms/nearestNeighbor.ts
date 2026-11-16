import { Location } from "@/src/data/mockData";

export interface RouteResult {
  route: Location[];
  totalDistance: number;
}

export function nearestNeighbor(
  locations: Location[],
  distanceMatrix: number[][]
): RouteResult {
  if (locations.length === 0) {
    return {
      route: [],
      totalDistance: 0,
    };
  }

  const visited = new Set<number>();
  const route: Location[] = [];

  let currentIndex = 0;
  let totalDistance = 0;

  visited.add(currentIndex);
  route.push(locations[currentIndex]);

  while (visited.size < locations.length) {
    let nearestIndex = -1;
    let shortestDistance = Infinity;

    for (let i = 0; i < locations.length; i++) {
      if (visited.has(i)) {
        continue;
      }

      const distance = distanceMatrix[currentIndex][i];

      if (distance < shortestDistance) {
        shortestDistance = distance;
        nearestIndex = i;
      }
    }

    if (nearestIndex === -1) {
      break;
    }

    visited.add(nearestIndex);
    route.push(locations[nearestIndex]);

    totalDistance += shortestDistance;
    currentIndex = nearestIndex;
  }

  // Back to the warehouse (index 0).
  totalDistance += distanceMatrix[currentIndex][0];
  route.push(locations[0]);

  return {
    route,
    totalDistance,
  };
}
