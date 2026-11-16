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
    console.error("OSRM nije dostupan:", error);
  }

  const distance = provider
    ? (a: Location, b: Location) => {
        const aIndex = allLocations.findIndex((loc) => loc.id === a.id);
        const bIndex = allLocations.findIndex((loc) => loc.id === b.id);

        if (aIndex === -1 || bIndex === -1) {
          throw new Error("Lokacija nije pronađena u matrici.");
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
        


  // const totalDeliveries = initialRoutes.reduce(
  //   (sum, courier) => sum + courier.deliveries.length,
  //   0
  // );

  // const relocateSavedPercent =
  //   geographicCost > 0
  //     ? (relocateSaved / geographicCost) * 100
  //     : 0;

  // console.log("Relocate optimizedDistance:", relocateDistance);

  // console.log(
  //   "Zbir relocateRoutes:",
  //   relocateRoutes.reduce((sum, route) => sum + route.totalDistance, 0)
  // );


return (
  <main className="min-h-screen bg-[#0b1120] px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-[1600px] space-y-8">

      {/* Zaglavlje */}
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
              Planiranje i optimizacija dostavnih ruta
            </p>
          </div>
        </div>

        {/* <span className="rounded-full border border-emerald-800 bg-emerald-950 px-3 py-1 text-sm text-emerald-400">
          Demo okruženje
        </span> */}
      </header>

      {/* Glavne statistike */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Kilometraža nakon relocate
          </p>
          <p className="mt-2 text-3xl font-bold">
            {relocateDistance.toFixed(2)} km
          </p>
          <p className="mt-2 text-sm text-emerald-400">
            ↓ {relocateSavedPercent.toFixed(2)}% nakon relocate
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
        </article> */}
{/* 
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Aktivni kuriri
          </p>
          <p className="mt-2 text-3xl font-bold">
            {courierCount}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Planirane dostavne rute
          </p>
        </article> */}

        {/* <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-sm text-slate-400">
            Prihvaćena premeštanja
          </p>
          <p className="mt-2 text-3xl font-bold">
            {assignmentOptimization.acceptedMoves}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Relocate optimizacija
          </p>
        </article> */}
      </section>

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
            ? "Udaljenosti se računaju na osnovu putne mreže preko OSRM-a. Vremena vožnje su procene i ne uključuju podatke o trenutnom saobraćaju."
            : "OSRM trenutno nije dostupan. Koriste se vazdušne udaljenosti između koordinata, pa se rezultati mogu razlikovati od stvarnih putnih udaljenosti."}
        </p>
      </footer>

    </div>
  </main>
);
}

