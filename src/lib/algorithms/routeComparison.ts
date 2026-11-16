import type { Location } from "@/src/data/mockData";
import { calculateDistance } from "./distance";

export interface RouteComparison {
  initialRoute: Location[];
  optimizedRoute: Location[];
  initialDistance: number;
  optimizedDistance: number;
  distanceSaved: number;
  savingsPercentage: number;
}

export function compareRoutes(
  warehouse: Location,
  deliveries: Location[],
  optimizedRoute: Location[]
): RouteComparison {
  // Starting route includes warehouse at the beginning and end.
  const initialRoute = [
    warehouse,
    ...deliveries,
    warehouse,
  ];

  // Calculate the total distance of the route, including the return to the warehouse.
  function calculateRouteDistance(route: Location[]): number {
    let totalDistance = 0;

    for (let i = 0; i < route.length - 1; i++) {
      totalDistance += calculateDistance(route[i], route[i + 1]);
    }

    return totalDistance;
  }

  const initialDistance = calculateRouteDistance(initialRoute);
  const optimizedDistance = calculateRouteDistance(optimizedRoute);

  const distanceSaved = initialDistance - optimizedDistance;

  const savingsPercentage =
    initialDistance > 0
      ? (distanceSaved / initialDistance) * 100
      : 0;

  return {
    initialRoute,
    optimizedRoute,
    initialDistance,
    optimizedDistance,
    distanceSaved,
    savingsPercentage,
  };
}
