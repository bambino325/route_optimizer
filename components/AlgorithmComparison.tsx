import type { OptimizationMetric } from "@/src/lib/algorithms/twoOpt";
import { formatMetric } from "@/src/lib/formatMetric";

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

  const swapSaved = swapInitialCost - swapOptimizedCost;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">
          Poređenje algoritama
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          {isDistance
            ? roadMatrixAvailable
              ? "Ukupna udaljenost po putnoj mreži za isti skup dostava."
              : "Ukupna vazdušna udaljenost za isti skup dostava."
            : "Poređenje redosleda obilaska prema procenjenom vremenu vožnje."}
        </p>
      </div>

    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            1. Balansirana raspodela
          </p>
          <p className="mt-2 text-2xl font-bold">
            {formatMetric(balancedDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Ravnomerna raspodela dostava po broju.
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            2. Geografska raspodela
          </p>
          <p className="mt-2 text-2xl font-bold text-blue-400">
            {formatMetric(geographicDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Grupisanje dostava prema geografskoj blizini.
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            3. Nakon Relocate
          </p>
          <p className="mt-2 text-2xl font-bold text-cyan-400">
            {formatMetric(relocateDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Ušteda: {formatMetric(relocateSaved, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Prihvaćena premeštanja: {relocateAcceptedMoves}
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            4. Nakon Swap
          </p>
          <p className="mt-2 text-2xl font-bold text-orange-400">
            {formatMetric(swapOptimizedCost, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Ušteda: {formatMetric(swapInitialCost - swapOptimizedCost, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Prihvaćene zamene: {acceptedSwaps}
          </p>
        </article>

        <article className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-5">
          <p className="text-sm text-slate-400">
            5. Nakon 2-opt
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {formatMetric(optimizedDistance, metric)}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Ušteda: {formatMetric(twoOptSaved, metric)}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Poboljšanja: {twoOptImprovements}
          </p>
        </article>
      </div>

      <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold">
              Ukupno poboljšanje u odnosu na balansiranu raspodelu
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Ušteda nakon svih faza optimizacije.
            </p>
          </div>

          <div className="text-right">
            <p className="text-2xl font-bold text-emerald-400">
              {formatMetric(totalSavedVsBalanced, metric)}
            </p>
            <p className="text-sm text-emerald-400">
              {totalSavedVsBalancedPercent.toFixed(2)}% manje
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
              Kurir {courier.courierId}
            </h3>

            <p className="mt-3 text-sm text-slate-400">
              Pre 2-opt
            </p>
            <p className="text-lg font-medium">
              {formatMetric(courier.initialDistance, metric)}
            </p>

            <p className="mt-3 text-sm text-slate-400">
              Posle 2-opt
            </p>
            <p className="text-lg font-medium text-purple-400">
              {formatMetric(courier.totalDistance, metric)}
            </p>

            <p className="mt-3 text-sm text-slate-400">
              Prihvaćena poboljšanja: {courier.improvements}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
