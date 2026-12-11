"use client";

import { useEffect, useMemo, useState } from "react";

import Map from "@/components/Map";
import CourierRouteCards from "@/components/CourierRouteCards";
import AlgorithmComparison from "@/components/AlgorithmComparison";
import ScenarioInput from "@/components/ScenarioInput";

import type { Location } from "@/src/data/mockData";
import type { CourierRoute } from "@/src/lib/algorithms/multiCourier";
import type { RouteTimeEstimate } from "@/src/lib/algorithms/deliveryTime";
import {
  optimizeRouteTwoOpt,
  type OptimizationMetric,
} from "@/src/lib/algorithms/twoOpt";
import { buildRoadRoute } from "@/src/lib/algorithms/roadRoute";
import { calculateRouteDuration } from "@/src/lib/algorithms/routeDuration";
import { calculateRouteTime } from "@/src/lib/algorithms/deliveryTime";
import { optimizeCourierSwaps } from "@/src/lib/algorithms/swap";
import {
  optimizeCourierAssignments,
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  type DistanceProvider,
 } from "@/src/lib/algorithms/multiCourier";
import { formatMetric } from "@/src/lib/formatMetric";
import type { RoutingProvider } from "@/src/lib/routing/types";
import {
  selectRoutingProvider,
} from "@/src/lib/routing/providerSelection";
import type { DeliveryScenario } from "@/src/types/scenario";

import { calculateDistance } from "@/src/lib/algorithms/distance";

type RoadRoute = {
  courierId: number;
  coordinates: [number, number][];
};

interface OptimizationDashboardProps {
  initialScenario: DeliveryScenario;
  demoScenario: DeliveryScenario;
}

function getRouteCost(
  route: Location[],
  locations: Location[],
  matrix: number[][]
): number {
  let total = 0;

  for (let i = 0; i < route.length - 1; i++) {
    const fromIndex = locations.findIndex(
      (location) => location.id === route[i].id
    );
    const toIndex = locations.findIndex(
      (location) => location.id === route[i + 1].id
    );

    if (fromIndex === -1 || toIndex === -1) continue;

    total += matrix[fromIndex][toIndex];
  }

  return total;
}



export default function OptimizationDashboard({
  initialScenario,
  demoScenario,
}: OptimizationDashboardProps) {
  const [scenario, setScenario] = useState<DeliveryScenario>(initialScenario);

  const [metric, setMetric] = useState<OptimizationMetric>("distance");

  const [roadRoutes, setRoadRoutes] = useState<RoadRoute[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [hasAppliedScenario, setHasAppliedScenario] = useState(false);

  const [distanceMatrix, setDistanceMatrix] = useState<number[][]>(() => {
    const locations = [
      initialScenario.warehouse,
      ...initialScenario.deliveries,
    ];

    return locations.map((from) =>
      locations.map((to) => calculateDistance(from, to))
    );
  });

  const [durationMatrix, setDurationMatrix] = useState<number[][] | null>(null);

  const [roadMatrixAvailable, setRoadMatrixAvailable] = useState(false);
  const [routingError, setRoutingError] = useState<string | null>(null);

  const locations = useMemo(
    () => [scenario.warehouse, ...scenario.deliveries],
    [scenario]
  );
  const scenarioLocationCount = locations.length;

  const routingProvider = useMemo(
    () => selectRoutingProvider(scenarioLocationCount),
    [scenarioLocationCount]
  );

  const distanceProvider: DistanceProvider = useMemo(
    () => ({
      locations,
      distances: distanceMatrix,
    }),
    [locations, distanceMatrix]
  );

  const initialRoutes = useMemo(
    () =>
      optimizeMultipleCouriersGeographically(
        scenario.warehouse,
        scenario.deliveries,
        scenario.courierCount,
        distanceProvider
      ),
    [scenario, distanceProvider]
  );

  const balancedRoutes = useMemo(
    () =>
      optimizeMultipleCouriers(
        scenario.warehouse,
        scenario.deliveries,
        scenario.courierCount,
        distanceProvider
      ),
    [scenario, distanceProvider]
  );

  const activeMatrix =
    metric === "duration" && durationMatrix
      ? durationMatrix
      : distanceMatrix;


useEffect(() => {
  const controller = new AbortController();

  const fallbackMatrix = locations.map((from) =>
    locations.map((to) => calculateDistance(from, to))
  );

  async function loadRoutingMatrix() {
    setRoadMatrixAvailable(false);
    setRoutingError(null);
    setDurationMatrix(null);

    // While waiting for the routing matrix to load,
    // use the fallback straight-line distance matrix
    setDistanceMatrix(fallbackMatrix);

    try {
      const response = await fetch("/api/routing/matrix", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          locations,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Routing matrix could not be loaded."
        );
      }

      const matrix = data as {
        distances: number[][];
        durations: number[][];
        provider: RoutingProvider;
      };

      if (matrix.provider !== routingProvider) {
        throw new Error("Routing provider selection did not match the scenario size.");
      }

      const isValidMatrix =
        matrix.distances.length === locations.length &&
        matrix.durations.length === locations.length &&
        matrix.distances.every(
          (row) => row.length === locations.length
        ) &&
        matrix.durations.every(
          (row) => row.length === locations.length
        );

      if (!isValidMatrix) {
        throw new Error("Routing provider returned an invalid matrix.");
      }

      setDistanceMatrix(matrix.distances);
      setDurationMatrix(matrix.durations);
      setRoadMatrixAvailable(true);
      } catch (error) {
        if (controller.signal.aborted) return;

        setDistanceMatrix(fallbackMatrix);
        setDurationMatrix(null);
        setRoadMatrixAvailable(false);

        setRoutingError(
          error instanceof Error
            ? error.message
            : "Routing matrix could not be loaded."
        );
      } finally {
      }
    }

    loadRoutingMatrix();

    return () => {
      controller.abort();
    };
  }, [locations, routingProvider]);




  const relocateResult = useMemo(
  () =>
    optimizeCourierAssignments(
      initialRoutes,
      locations,
      activeMatrix,
      distanceMatrix,
      100
    ),
  [initialRoutes, locations, activeMatrix, distanceMatrix]
);

const relocateRoutes = relocateResult.routes;

const swapResult = useMemo(
  () =>
    optimizeCourierSwaps(
      relocateRoutes,
      locations,
      activeMatrix,
      distanceMatrix,
      100
    ),
  [relocateRoutes, locations, activeMatrix, distanceMatrix]
);

const twoOptResults = useMemo(
  () =>
    swapResult.routes.map((courier) =>
      optimizeRouteTwoOpt(
        courier.route,
        courier.courierId,
        activeMatrix,
        locations
      )
    ),
  [swapResult, activeMatrix, locations]
);

  const optimizedRoutes: CourierRoute[] = useMemo(
    () =>
      twoOptResults.map((result) => ({
        courierId: result.courierId,
        deliveries: result.deliveries,
        route: result.route,
        totalDistance: getRouteCost(
          result.route,
          locations,
          distanceMatrix
        ),
      })),
    [twoOptResults, locations, distanceMatrix]
  );


  const twoOptImprovements = twoOptResults.reduce(
    (sum, result) => sum + result.improvements,
    0
  );

  const timeEstimates: RouteTimeEstimate[] = useMemo(() => {
    if (!durationMatrix) return [];

    return optimizedRoutes.map((courier) => {
      const drivingSeconds = calculateRouteDuration(
        courier.route,
        locations,
        durationMatrix
      );

      return calculateRouteTime(
        courier.courierId,
        drivingSeconds,
        courier.deliveries.length
      );
    });
  }, [optimizedRoutes, locations, durationMatrix]);

  useEffect(() => {
    let cancelled = false;

    async function updateRoadRoutes() {
      const fallback = optimizedRoutes.map((courier) => ({
        courierId: courier.courierId,
        coordinates: courier.route.map(
          (location) => [location.lat, location.lng] as [number, number]
        ),
      }));

      if (!roadMatrixAvailable) {
        setRoadRoutes(fallback);
        setRouteError(routingError);
        setLoadingRoutes(false);
        return;
      }

      setLoadingRoutes(true);
      setRouteError(null);

      try {
        const results = await Promise.all(
          optimizedRoutes.map(async (courier) => ({
            courierId: courier.courierId,
            coordinates: await buildRoadRoute(courier.route, scenarioLocationCount),
          }))
        );

        if (!cancelled) {
          setRoadRoutes(results);
        }
      } catch (error) {
        if (!cancelled) {
          setRoadRoutes(fallback);
          setRouteError(
            error instanceof Error ? error.message : "Road route geometry could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingRoutes(false);
        }
      }
    }

    updateRoadRoutes();

    return () => {
      cancelled = true;
    };
  }, [optimizedRoutes, routingProvider, roadMatrixAvailable, routingError, scenarioLocationCount]);

const twoOptComparison = twoOptResults.map((result) => ({
  courierId: result.courierId,
  initialDistance: result.initialCost,
  totalDistance: result.totalCost,
  improvements: result.improvements,
}));

    const balancedCost = balancedRoutes.reduce(
      (sum, courier) =>
        sum + getRouteCost(courier.route, locations, activeMatrix),
      0
    );

    const geographicCost = initialRoutes.reduce(
      (sum, courier) =>
        sum + getRouteCost(courier.route, locations, activeMatrix),
      0
    );

    


    const relocateCost = relocateResult.optimizedCost;

    const twoOptInitialCost = twoOptResults.reduce(
      (sum, result) => sum + result.initialCost,
      0
    );

    const twoOptFinalCost = twoOptResults.reduce(
      (sum, result) => sum + result.totalCost,
      0
    );

    const totalSavedVsBalanced = balancedCost - twoOptFinalCost;

    const totalSavedVsBalancedPercent =
      balancedCost > 0
        ? (totalSavedVsBalanced / balancedCost) * 100
        : 0;

    const relocateSaved = geographicCost - relocateCost;
    const twoOptSaved = twoOptInitialCost - twoOptFinalCost;

    const totalDeliveries = initialRoutes.reduce(
      (sum, courier) => sum + courier.deliveries.length,
      0
    );

    const handleScenarioApply = (nextScenario: DeliveryScenario) => {
    const nextLocations = [
      nextScenario.warehouse,
      ...nextScenario.deliveries,
    ];

    const fallbackMatrix = nextLocations.map((from) =>
      nextLocations.map((to) => calculateDistance(from, to))
    );

    setScenario(nextScenario);
    setHasAppliedScenario(true);
    setDistanceMatrix(fallbackMatrix);
    setDurationMatrix(null);

    setRoadMatrixAvailable(false);
    setRoutingError(null);
    setRouteError(null);
    setRoadRoutes([]);

    setMetric("distance");
  };

  return (
    <div className="space-y-8">
      <ScenarioInput
        initialScenario={initialScenario}
        demoScenario={demoScenario}
        onApply={handleScenarioApply}
      />

      {hasAppliedScenario && routeError && (
        <p role="status" className="rounded-lg border border-amber-900 bg-amber-950/40 px-4 py-3 text-sm text-amber-300">
          Road routing unavailable. Straight-line distances are being used. {routeError}
        </p>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Final Optimized Result
          </p>
          <p className="mt-2 text-3xl font-bold">
            {formatMetric(twoOptFinalCost, metric)}
          </p>
          <p className="mt-2 text-sm text-emerald-400">
            ↓ {totalSavedVsBalancedPercent.toFixed(2)}% vs. Balanced Distribution
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Total Deliveries
          </p>
          <p className="mt-2 text-3xl font-bold">
            {totalDeliveries}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            All Assigned Locations
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Active Couriers
          </p>
          <p className="mt-2 text-3xl font-bold">
            {initialRoutes.length}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Planned Delivery Routes
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Accepted Relocations
          </p>
          <p className="mt-2 text-3xl font-bold">
            {relocateResult.acceptedMoves}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Relocate Optimization
          </p>
        </article>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-lg font-semibold">
          Optimization Criterion
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          Select whether 2-opt should minimize the total distance
          or the estimated travel time.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setMetric("distance")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              metric === "distance"
                ? "bg-blue-600 text-white"
                : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Shortest Distance
          </button>

          <button
            type="button"
            disabled={!durationMatrix}
            onClick={() => setMetric("duration")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
              metric === "duration"
                ? "bg-blue-600 text-white"
                : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Shortest Duration
          </button>
        </div>

        {!durationMatrix && (
          <p className="mt-3 text-sm text-amber-400">
            Optimization by duration is unavailable because the routing matrix
            of travel times is not loaded.
          </p>
        )}

        <p className="mt-3 text-sm text-slate-400">
          Current Criterion:{" "}
          <span className="font-medium text-white">
            {metric === "distance"
              ? "shortest distance"
              : "shortest travel time"}
          </span>
        </p>
      </section>


      <Map routes={optimizedRoutes} roadRoutes={roadRoutes} />

      {loadingRoutes && (
        <p className="text-sm text-slate-400">
          Updating routes on the map...
        </p>
      )}

      <CourierRouteCards
        couriers={optimizedRoutes}
        timeEstimates={timeEstimates}
      />

    <AlgorithmComparison
      metric={metric}
      roadMatrixAvailable={roadMatrixAvailable}
      balancedDistance={balancedCost}
      geographicDistance={geographicCost}
      relocateDistance={relocateCost}
      relocateSaved={relocateSaved}
      relocateAcceptedMoves={relocateResult.acceptedMoves}
      swapInitialCost={swapResult.initialCost}
      swapOptimizedCost={swapResult.optimizedCost}
      acceptedSwaps={swapResult.acceptedSwaps}
      optimizedDistance={twoOptFinalCost}
      totalSavedVsBalanced={totalSavedVsBalanced}
      totalSavedVsBalancedPercent={totalSavedVsBalancedPercent}
      twoOptSaved={twoOptSaved}
      twoOptImprovements={twoOptImprovements}
      twoOptResults={twoOptComparison}
    />
    </div>
  );
}
