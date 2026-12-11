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
import { calculateRouteCost } from "@/src/lib/algorithms/routeCost";
import { buildDistanceMatrix } from "@/src/lib/algorithms/distanceMatrix";
import type { RoadDistanceMatrix } from "@/src/lib/algorithms/roadDistanceMatrix";
import { calculateRouteTime } from "@/src/lib/algorithms/deliveryTime";
import { optimizeCourierSwaps } from "@/src/lib/algorithms/swap";
import {
  optimizeCourierAssignments,
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  type DistanceProvider,
 } from "@/src/lib/algorithms/multiCourier";
import { formatMetric } from "@/src/lib/formatMetric";
import {
  getRoutingProviderLabel,
  type RoutingProvider,
} from "@/src/lib/routing/types";
import { selectRoutingProvider } from "@/src/lib/routing/providerSelection";
import type { DeliveryScenario } from "@/src/types/scenario";

// Safety limit only; the searches normally stop at a local optimum much earlier.
const MAX_OPTIMIZATION_ITERATIONS = 1000;

type RoadRoute = {
  courierId: number;
  coordinates: [number, number][];
};

// Each async result remembers the input it was requested for. A result for
// another input is ignored, so stale data never has to be reset by hand.
type MatrixResult = {
  locations: Location[];
  matrix: RoadDistanceMatrix | null;
  error: string | null;
};

type GeometryResult = {
  routes: CourierRoute[];
  roadRoutes: RoadRoute[];
  error: string | null;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

interface OptimizationDashboardProps {
  initialScenario: DeliveryScenario;
  demoScenario: DeliveryScenario;
}

export default function OptimizationDashboard({
  initialScenario,
  demoScenario,
}: OptimizationDashboardProps) {
  const [scenario, setScenario] = useState<DeliveryScenario>(initialScenario);
  const [scenarioVersion, setScenarioVersion] = useState(0);

  const [selectedMetric, setMetric] = useState<OptimizationMetric>("distance");

  const [matrixResult, setMatrixResult] = useState<MatrixResult | null>(null);
  const [geometryResult, setGeometryResult] = useState<GeometryResult | null>(null);

  const locations = useMemo(
    () => [scenario.warehouse, ...scenario.deliveries],
    [scenario]
  );
  const scenarioLocationCount = locations.length;
  const routingProvider = selectRoutingProvider(scenarioLocationCount);

  const currentMatrixResult =
    matrixResult?.locations === locations ? matrixResult : null;
  const roadMatrix = currentMatrixResult?.matrix ?? null;
  const roadMatrixAvailable = roadMatrix !== null;
  const loadingMatrix = currentMatrixResult === null;
  const matrixError = currentMatrixResult?.error ?? null;

  // Straight-line distances are used until (or unless) road data is available.
  const straightLineMatrix = useMemo(
    () => buildDistanceMatrix(locations),
    [locations]
  );
  const distanceMatrix = roadMatrix?.distances ?? straightLineMatrix;
  const durationMatrix = roadMatrix?.durations ?? null;

  const metric: OptimizationMetric = durationMatrix ? selectedMetric : "distance";
  const activeMatrix =
    metric === "duration" && durationMatrix ? durationMatrix : distanceMatrix;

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

  useEffect(() => {
    const controller = new AbortController();

    async function loadRoutingMatrix() {
      try {
        const response = await fetch("/api/routing/matrix", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ locations }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error ?? "Routing matrix could not be loaded.");
        }

        const { distances, durations, provider } = data as RoadDistanceMatrix & {
          provider: RoutingProvider;
        };

        if (provider !== routingProvider) {
          throw new Error("Routing provider selection did not match the scenario size.");
        }

        const isValidMatrix = [distances, durations].every(
          (matrix) =>
            matrix.length === locations.length &&
            matrix.every((row) => row.length === locations.length)
        );

        if (!isValidMatrix) {
          throw new Error("Routing provider returned an invalid matrix.");
        }

        if (controller.signal.aborted) return;
        setMatrixResult({ locations, matrix: { distances, durations }, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;

        setMatrixResult({
          locations,
          matrix: null,
          error: getErrorMessage(error, "Routing matrix could not be loaded."),
        });
      }
    }

    void loadRoutingMatrix();

    return () => controller.abort();
  }, [locations, routingProvider]);

  const relocateResult = useMemo(
    () =>
      optimizeCourierAssignments(
        initialRoutes,
        locations,
        activeMatrix,
        distanceMatrix,
        MAX_OPTIMIZATION_ITERATIONS
      ),
    [initialRoutes, locations, activeMatrix, distanceMatrix]
  );

  const swapResult = useMemo(
    () =>
      optimizeCourierSwaps(
        relocateResult.routes,
        locations,
        activeMatrix,
        distanceMatrix,
        MAX_OPTIMIZATION_ITERATIONS
      ),
    [relocateResult, locations, activeMatrix, distanceMatrix]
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
        totalDistance: calculateRouteCost(result.route, locations, distanceMatrix),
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
      const drivingSeconds = calculateRouteCost(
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

  const straightRoutes: RoadRoute[] = useMemo(
    () =>
      optimizedRoutes.map((courier) => ({
        courierId: courier.courierId,
        coordinates: courier.route.map(({ lat, lng }) => [lat, lng]),
      })),
    [optimizedRoutes]
  );

  useEffect(() => {
    if (!roadMatrixAvailable) return;

    const controller = new AbortController();

    async function loadRoadRoutes() {
      const results = await Promise.allSettled(
        optimizedRoutes.map((courier) =>
          buildRoadRoute(courier.route, scenarioLocationCount, controller.signal)
        )
      );

      if (controller.signal.aborted) return;

      const failure = results.find((result) => result.status === "rejected");

      // Keep road geometry for every courier whose request succeeded.
      setGeometryResult({
        routes: optimizedRoutes,
        roadRoutes: results.map((result, index) =>
          result.status === "fulfilled"
            ? {
                courierId: optimizedRoutes[index].courierId,
                coordinates: result.value,
              }
            : straightRoutes[index]
        ),
        error: failure
          ? getErrorMessage(failure.reason, "Road route geometry could not be loaded.")
          : null,
      });
    }

    void loadRoadRoutes();

    return () => controller.abort();
  }, [optimizedRoutes, straightRoutes, roadMatrixAvailable, scenarioLocationCount]);

  const currentGeometry =
    roadMatrixAvailable && geometryResult?.routes === optimizedRoutes
      ? geometryResult
      : null;
  const loadingRoutes = roadMatrixAvailable && currentGeometry === null;

  const twoOptComparison = twoOptResults.map((result) => ({
    courierId: result.courierId,
    initialDistance: result.initialCost,
    totalDistance: result.totalCost,
    improvements: result.improvements,
  }));

  const balancedCost = balancedRoutes.reduce(
    (sum, courier) =>
      sum + calculateRouteCost(courier.route, locations, activeMatrix),
    0
  );

  const geographicCost = initialRoutes.reduce(
    (sum, courier) =>
      sum + calculateRouteCost(courier.route, locations, activeMatrix),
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
    setScenario(nextScenario);
    setScenarioVersion((current) => current + 1);
    setMetric("distance");
  };

  return (
    <div className="space-y-8">
      <ScenarioInput
        initialScenario={initialScenario}
        demoScenario={demoScenario}
        onApply={handleScenarioApply}
      />

      <p className="text-sm text-slate-400">
        Routing provider:{" "}
        <span className="font-medium text-white">
          {getRoutingProviderLabel(routingProvider)}
        </span>
        {loadingMatrix &&
          " · Loading road distances, straight-line estimates are shown meanwhile..."}
      </p>

      {matrixError && (
        <p role="status" className="rounded-lg border border-amber-900 bg-amber-950/40 px-4 py-3 text-sm text-amber-300">
          Road routing unavailable. Straight-line distances are being used. {matrixError}
        </p>
      )}

      {currentGeometry?.error && (
        <p role="status" className="rounded-lg border border-amber-900 bg-amber-950/40 px-4 py-3 text-sm text-amber-300">
          Some routes are drawn as straight lines on the map. Distances and times
          still use road data. {currentGeometry.error}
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
          Select whether the optimization should minimize the total distance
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

        {!durationMatrix && !loadingMatrix && (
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

      <Map
        key={`map-${scenarioVersion}`}
        routes={optimizedRoutes}
        roadRoutes={currentGeometry?.roadRoutes ?? straightRoutes}
      />

      {loadingRoutes && (
        <p className="text-sm text-slate-400">
          Updating routes on the map...
        </p>
      )}

      <CourierRouteCards
        key={`cards-${scenarioVersion}`}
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
