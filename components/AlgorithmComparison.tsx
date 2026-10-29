interface AlgorithmComparisonProps {
  roadMatrixAvailable: boolean;
  balancedDistance: number;
  geographicDistance: number;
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
}

export default function AlgorithmComparison({
  roadMatrixAvailable,
  balancedDistance,
  geographicDistance,
  optimizedDistance,
  relocateSaved,
  totalSavedVsBalanced,
  totalSavedVsBalancedPercent,
  twoOptSaved,
  twoOptImprovements,
  twoOptResults,
}: AlgorithmComparisonProps) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">
          Poređenje algoritama
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          {roadMatrixAvailable
            ? "Ukupna udaljenost po putnoj mreži za isti skup dostava."
            : "Ukupna vazdušna udaljenost za isti skup dostava."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            1. Balansirana raspodela
          </p>

          <p className="mt-2 text-2xl font-bold">
            {balancedDistance.toFixed(2)} km
          </p>

          <p className="mt-2 text-sm text-slate-400">
            Dostave se raspoređuju približno ravnomerno po broju.
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            2. Geografska raspodela
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-400">
            {geographicDistance.toFixed(2)} km
          </p>

          <p className="mt-2 text-sm text-slate-400">
            Dostave se grupišu prema geografskoj blizini.
          </p>
        </article>

        <article className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-5">
          <p className="text-sm text-slate-400">
            3. Geografska + relocate
          </p>

          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {optimizedDistance.toFixed(2)} km
          </p>

          <p className="mt-2 text-sm text-emerald-400">
            {relocateSaved.toFixed(2)} km manje od početne geografske
            raspodele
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
              Poređenje početnog pristupa sa geografskom raspodelom i
              relocate optimizacijom.
            </p>
          </div>

          <div className="text-right">
            <p className="text-2xl font-bold text-emerald-400">
              {totalSavedVsBalanced.toFixed(2)} km
            </p>

            <p className="text-sm text-emerald-400">
              {totalSavedVsBalancedPercent.toFixed(2)}% manje
            </p>
          </div>
        </div>
      </article>

      <article className="rounded-xl border border-purple-900 bg-purple-950/30 p-5">
        <p className="text-sm text-slate-400">
          4. Relocate + 2-opt
        </p>

        <p className="mt-2 text-2xl font-bold text-purple-400">
          {optimizedDistance.toFixed(2)} km
        </p>

        <p className="mt-2 text-sm text-slate-300">
          Dodatna ušteda nakon relocate: {twoOptSaved.toFixed(2)} km
        </p>

        <p className="mt-1 text-sm text-slate-400">
          Prihvaćena poboljšanja redosleda: {twoOptImprovements}
        </p>
      </article>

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
              {courier.initialDistance.toFixed(2)} km
            </p>

            <p className="mt-3 text-sm text-slate-400">
              Posle 2-opt
            </p>

            <p className="text-lg font-medium text-purple-400">
              {courier.totalDistance.toFixed(2)} km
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
