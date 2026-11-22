import OptimizationDashboard from "@/components/OptimizationDashboard";

import { warehouse, deliveries } from "@/src/data/mockData";

import {
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  type DistanceProvider,
} from "@/src/lib/algorithms/multiCourier";

import { buildRoadDistanceMatrix } from "@/src/lib/algorithms/roadDistanceMatrix";
import { calculateDistance } from "@/src/lib/algorithms/distance";
import { getDefaultRoutingProvider } from "@/src/lib/routing/server";
import { getRoutingProviderLabel, isRoutingProvider } from "@/src/lib/routing/types";

interface HomeProps {
  searchParams: Promise<{ provider?: string | string[] }>;
}

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const requestedProvider = Array.isArray(params.provider)
    ? params.provider[0]
    : params.provider;
  const routingProvider = isRoutingProvider(requestedProvider)
    ? requestedProvider
    : getDefaultRoutingProvider();
  const courierCount = 3;

  const allLocations = [warehouse, ...deliveries];

  let provider: DistanceProvider | undefined;
  let roadMatrixAvailable = false;

  let roadDurations: number[][] | undefined;
  let routingError: string | null = null;

  try {
    const roadMatrix = await buildRoadDistanceMatrix(allLocations, routingProvider);

    provider = {
      locations: allLocations,
      distances: roadMatrix.distances,
    };

    roadDurations = roadMatrix.durations;

    roadMatrixAvailable = true;
  } catch (error) {
    routingError = error instanceof Error ? error.message : "Routing provider is unavailable.";
  }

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
        routingProvider={routingProvider}
        routingError={routingError}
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
            ? `Distances and travel times use the road network via ${getRoutingProviderLabel(routingProvider)}. Travel times do not include real-time traffic data.`
            : `Road routing via ${getRoutingProviderLabel(routingProvider)} is unavailable. Aerial distances are being used, so results may differ from actual road distances.`}
        </p>
      </footer>

    </div>
  </main>
);
}

