"use client";

import { useEffect, useMemo, useState } from "react";

import Map from "@/components/Map";
import CourierRouteCards from "@/components/CourierRouteCards";
import AlgorithmComparison from "@/components/AlgorithmComparison";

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
import { optimizeCourierAssignments } from "@/src/lib/algorithms/multiCourier";
import { formatMetric } from "@/src/lib/formatMetric";

type RoadRoute = {
  courierId: number;
  coordinates: [number, number][];
};

interface OptimizationDashboardProps {
  locations: Location[];
  initialRoutes: CourierRoute[];
  balancedRoutes: CourierRoute[];
  distanceMatrix: number[][];
  durationMatrix: number[][] | null;
  roadMatrixAvailable: boolean;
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
  locations,
  initialRoutes,
  balancedRoutes,
  distanceMatrix,
  durationMatrix,
  roadMatrixAvailable,
}: OptimizationDashboardProps) {
  const [metric, setMetric] = useState<OptimizationMetric>("distance");
  const [roadRoutes, setRoadRoutes] = useState<RoadRoute[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(false);

  const activeMatrix =
    metric === "duration" && durationMatrix
      ? durationMatrix
      : distanceMatrix;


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



  
  // const twoOptInitialCost = twoOptResults.reduce(
  //   (sum, result) => sum + result.initialCost,
  //   0
  // );

  // const twoOptFinalCost = twoOptResults.reduce(
  //   (sum, result) => sum + result.totalCost,
  //   0
  // );

  // const twoOptSaved = twoOptInitialCost - twoOptFinalCost;

  const twoOptImprovements = twoOptResults.reduce(
    (sum, result) => sum + result.improvements,
    0
  );

  const optimizedDistance = optimizedRoutes.reduce(
    (sum, courier) => sum + courier.totalDistance,
    0
  );

  // const totalSavedVsBalanced = balancedDistance - optimizedDistance;

  // const totalSavedVsBalancedPercent =
  //   balancedDistance > 0
  //     ? (totalSavedVsBalanced / balancedDistance) * 100
  //     : 0;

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
      setLoadingRoutes(true);

      try {
        const results = await Promise.all(
          optimizedRoutes.map(async (courier) => ({
            courierId: courier.courierId,
            coordinates: await buildRoadRoute(courier.route),
          }))
        );

        if (!cancelled) {
          setRoadRoutes(results);
        }
      } catch (error) {
        console.error("Greška pri učitavanju putanja:", error);

        const fallback = optimizedRoutes.map((courier) => ({
          courierId: courier.courierId,
          coordinates: courier.route.map(
            (location) =>
              [location.lat, location.lng] as [number, number]
          ),
        }));

        if (!cancelled) {
          setRoadRoutes(fallback);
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
  }, [optimizedRoutes]);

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

    const swapCost = swapResult.optimizedCost;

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
    const swapSaved = relocateCost - swapCost;
    const twoOptSaved = twoOptInitialCost - twoOptFinalCost;

    const totalDeliveries = initialRoutes.reduce(
      (sum, courier) => sum + courier.deliveries.length,
      0
    );

    const relocateSavedPercent =
      geographicCost > 0
        ? (relocateSaved / geographicCost) * 100
        : 0;


  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Trošak nakon Relocate
          </p>
          <p className="mt-2 text-3xl font-bold">
            {formatMetric(relocateCost, metric)}
          </p>
          <p className="mt-2 text-sm text-emerald-400">
            ↓ {relocateSavedPercent.toFixed(2)}% nakon Relocate
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Ukupan broj dostava
          </p>
          <p className="mt-2 text-3xl font-bold">
            {totalDeliveries}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Sve dodeljene lokacije
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Aktivni kuriri
          </p>
          <p className="mt-2 text-3xl font-bold">
            {initialRoutes.length}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Planirane dostavne rute
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Prihvaćena premeštanja
          </p>
          <p className="mt-2 text-3xl font-bold">
            {relocateResult.acceptedMoves}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Relocate optimizacija
          </p>
        </article>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-lg font-semibold">
          Kriterijum optimizacije
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          Izaberi da li 2-opt treba da minimizuje ukupnu udaljenost
          ili procenjeno vreme vožnje.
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
            Najkraća udaljenost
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
            Najkraće vreme
          </button>
        </div>

        {!durationMatrix && (
          <p className="mt-3 text-sm text-amber-400">
            Optimizacija po vremenu nije dostupna jer OSRM matrica
            trajanja nije učitana.
          </p>
        )}

        <p className="mt-3 text-sm text-slate-400">
          Trenutni kriterijum:{" "}
          <span className="font-medium text-white">
            {metric === "distance"
              ? "minimalna udaljenost"
              : "minimalno vreme vožnje"}
          </span>
        </p>
      </section>


    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-lg font-semibold">
        Swap optimizacija
      </h2>

      <p className="mt-1 text-sm text-slate-400">
        Zamena dostava između različitih kurira radi smanjenja
        ukupnog troška flote.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            Trošak pre Swap-a
          </p>
          <p className="mt-1 text-xl font-semibold">
            {formatMetric(swapResult.initialCost, metric)}
          </p>
        </div>

        <div className="rounded-lg bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            Trošak nakon Swap-a
          </p>
          <p className="mt-1 text-xl font-semibold">
            {formatMetric(swapResult.optimizedCost, metric)}
          </p>
        </div>

        <div className="rounded-lg bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            Prihvaćene zamene
          </p>
          <p className="mt-1 text-xl font-semibold">
            {swapResult.acceptedSwaps}
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate-400">
        Poboljšanje:
        {" "}
        <span className="font-medium text-emerald-400">
          {formatMetric(
            swapResult.initialCost - swapResult.optimizedCost,
            metric
          )}
        </span>
      </p>
    </section>


      <Map routes={optimizedRoutes} roadRoutes={roadRoutes} />

      {loadingRoutes && (
        <p className="text-sm text-slate-400">
          Ažuriranje putanja na mapi...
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
