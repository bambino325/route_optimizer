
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
  // Početna ruta prati redosled adresa iz mockData.ts.
  const initialRoute = [
    warehouse,
    ...deliveries,
    warehouse,
  ];

  // Računamo ukupnu udaljenost rute, uključujući povratak u magacin.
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
