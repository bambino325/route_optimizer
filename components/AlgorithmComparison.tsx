import type { OptimizationMetric } from "@/src/lib/algorithms/twoOpt";
import { formatMetric } from "@/src/lib/formatMetric";
import AlgorithmInfo from "@/components/AlgorithmInfo";

interface AlgorithmComparisonProps {
  metric: OptimizationMetric;
  roadMatrixAvailable: boolean;
  balancedDistance: number;
  geographicDistance: number;
  relocateDistance: number;
  swapInitialCost: number;
  swapOptimizedCost: number;
  acceptedSwaps: number;
  optimizedDistance: number;
  relocateSaved: number;
  totalSavedVsBalanced: number;
  totalSavedVsBalancedPercent: number;
  twoOptSaved: number;
  twoOptImprovements: number;
  twoOptResults: {
    courierId: number;
    initialDistance: number;
    totalDistance: number;
    improvements: number;
  }[];
  relocateAcceptedMoves: number;
}


export default function AlgorithmComparison({
  metric,
  roadMatrixAvailable,
  balancedDistance,
  geographicDistance,
  relocateDistance,
  swapInitialCost,
  swapOptimizedCost,
  acceptedSwaps,
  optimizedDistance,
  relocateSaved,
  totalSavedVsBalanced,
  totalSavedVsBalancedPercent,
  twoOptSaved,
  twoOptImprovements,
  twoOptResults,
  relocateAcceptedMoves,
}: AlgorithmComparisonProps) {
  const isDistance = metric === "distance";

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">
          Algorithm Comparison
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          {isDistance
            ? roadMatrixAvailable
              ? "Total distance on the road network for the same set of deliveries."
              : "Total aerial distance for the same set of deliveries. Relocate, Swap, and 2-opt still run, but optimize these straight-line estimates rather than road routes."
            : "Comparison of delivery order based on estimated travel time."}
        </p>
      </div>

    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            1. Balanced Distribution
          </p>

            <AlgorithmInfo
              title="Balanced Distribution"
              description="Distributes deliveries as evenly as possible among available couriers based on the number of deliveries."
              details="This is the baseline scenario. It does not directly optimize geographical distance or travel time."
            />

          <p className="mt-2 text-2xl font-bold">
            {formatMetric(balancedDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Balanced distribution of deliveries by number.
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            2. Geographical Distribution
          </p>

            <AlgorithmInfo
              title="Geographic Distribution"
              description="Groups geographically close delivery locations and assigns them to couriers to reduce unnecessary travel between distant areas."
              details="Uses location distances to generate an initial assignment. This is a heuristic approach and does not guarantee a globally optimal distribution."
            />

          <p className="mt-2 text-2xl font-bold text-blue-400">
            {formatMetric(geographicDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Grouping deliveries by geographical proximity.
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            3. After Relocate
          </p>

            <AlgorithmInfo
              title="Relocate"
              description="Moves individual deliveries between couriers and tests different insertion positions to reduce the overall fleet cost."
              details="A move is accepted only if it improves the total objective while respecting delivery assignment constraints."
            />

          <p className="mt-2 text-2xl font-bold text-cyan-400">
            {formatMetric(relocateDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Savings: {formatMetric(relocateSaved, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Accepted Relocations: {relocateAcceptedMoves}
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            4. After Swap
          </p>

            <AlgorithmInfo
                title="Swap"
                description="Exchanges delivery locations between different couriers to improve the overall fleet assignment."
                details="A swap is accepted only when it reduces the total fleet cost. Unlike Relocate, it exchanges two deliveries rather than moving one delivery independently."
              />

          <p className="mt-2 text-2xl font-bold text-orange-400">
            {formatMetric(swapOptimizedCost, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Savings: {formatMetric(swapInitialCost - swapOptimizedCost, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Accepted Swaps: {acceptedSwaps}
          </p>
        </article>

        <article className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-5">
          <p className="text-sm text-slate-400">
            5. After 2-opt
          </p>

            <AlgorithmInfo
                title="2-opt"
                description="Improves each courier's route by reversing segments of the delivery sequence and evaluating alternative visiting orders."
                details="Optimizes the route order without changing delivery assignments. The warehouse remains the starting and ending point."
              />

          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {formatMetric(optimizedDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Savings: {formatMetric(twoOptSaved, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Improvements: {twoOptImprovements}
          </p>
        </article>
      </div>

      <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold">
              Total Improvement vs. Balanced Distribution
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Savings after all optimization phases.
            </p>
          </div>

          <div className="text-right">
            <p className="text-2xl font-bold text-emerald-400">
              {formatMetric(totalSavedVsBalanced, metric)}
            </p>
            <p className="text-sm text-emerald-400">
              {totalSavedVsBalancedPercent.toFixed(2)}% less
            </p>
          </div>
        </div>
      </article>
    </>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {twoOptResults.map((courier) => (
          <article
            key={courier.courierId}
            className="rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <h3 className="font-semibold">
              Courier {courier.courierId}
            </h3>

            <p className="mt-3 text-sm text-slate-400">
              Before 2-opt
            </p>
            <p className="text-lg font-medium">
              {formatMetric(courier.initialDistance, metric)}
            </p>

            <p className="mt-3 text-sm text-slate-400">
              After 2-opt
            </p>
            <p className="text-lg font-medium text-purple-400">
              {formatMetric(courier.totalDistance, metric)}
            </p>

            <p className="mt-3 text-sm text-slate-400">
              Accepted Improvements: {courier.improvements}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
