import OptimizationDashboard from "@/components/OptimizationDashboard";

import { warehouse, deliveries } from "@/src/data/mockData";
import type { Location } from "@/src/data/mockData";

import {
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  type DistanceProvider,
} from "@/src/lib/algorithms/multiCourier";

import { buildRoadDistanceMatrix } from "@/src/lib/algorithms/roadDistanceMatrix";
import { calculateDistance } from "@/src/lib/algorithms/distance";
export default async function Home() {
  const courierCount = 3;

  const allLocations = [warehouse, ...deliveries];

  let provider: DistanceProvider | undefined;
  let roadMatrixAvailable = false;

  let roadDurations: number[][] | undefined;

  try {
    const roadMatrix = await buildRoadDistanceMatrix(allLocations);

    provider = {
      locations: allLocations,
      distances: roadMatrix.distances,
    };

    roadDurations = roadMatrix.durations;

    roadMatrixAvailable = true;
  } catch (error) {
    console.error("OSRM not available:", error);
  }

  const distance = provider
    ? (a: Location, b: Location) => {
        const aIndex = allLocations.findIndex((loc) => loc.id === a.id);
        const bIndex = allLocations.findIndex((loc) => loc.id === b.id);

        if (aIndex === -1 || bIndex === -1) {
          throw new Error("Location not found in matrix.");
        }

        return provider!.distances[aIndex][bIndex];
      }
    : calculateDistance;  


const balancedRoutes = optimizeMultipleCouriers(
  warehouse,
  deliveries,
  courierCount,
  provider
);

const geographicRoutes = optimizeMultipleCouriersGeographically(
  warehouse,
  deliveries,
  courierCount,
  provider
);

const balancedDistance = balancedRoutes.reduce(
  (sum, courier) => sum + courier.totalDistance,
  0
);

const geographicDistance = geographicRoutes.reduce(
  (sum, courier) => sum + courier.totalDistance,
  0
);

const distanceMatrix=
          provider?.distances ??
          allLocations.map((from) =>
            allLocations.map((to) => calculateDistance(from, to))
          );
        


return (
  <main className="min-h-screen bg-[#0b1120] px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-[1600px] space-y-8">

      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
            <span className="text-xl">↗</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Logistics Route Optimizer
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Route Planning and Optimization
            </p>
          </div>
        </div>

      </header>


      <OptimizationDashboard
        locations={allLocations}
        initialRoutes={geographicRoutes}
        balancedRoutes={balancedRoutes}
        distanceMatrix={distanceMatrix}
        durationMatrix={roadDurations ?? null}
        roadMatrixAvailable={roadMatrixAvailable}
      />

      {/* Footer */}
      <footer className="border-t border-slate-800 pt-4 text-sm text-slate-500">
        <p>
          {roadMatrixAvailable
            ? "Distances are calculated based on the road network via OSRM. Travel times are estimates and do not include real-time traffic data."
            : "OSRM is currently not available. Aerial distances between coordinates are used, so results may differ from actual travel distances."}
        </p>
      </footer>

    </div>
  </main>
);
}

