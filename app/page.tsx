import Map from "@/components/Map";
import CourierRouteCards from "@/components/CourierRouteCards";
import AlgorithmComparison from "@/components/AlgorithmComparison";

import { warehouse, deliveries } from "@/src/data/mockData";
import type { Location } from "@/src/data/mockData";

import {
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  optimizeCourierAssignments,
  type CourierRoute,
  type DistanceProvider,
} from "@/src/lib/algorithms/multiCourier";

import { optimizeRouteTwoOpt } from "@/src/lib/algorithms/twoOpt";
import { buildRoadDistanceMatrix } from "@/src/lib/algorithms/roadDistanceMatrix";
import { calculateDistance } from "@/src/lib/algorithms/distance";
import { buildRoadRoute } from "@/src/lib/algorithms/roadRoute";
import { calculateRouteDuration } from "@/src/lib/algorithms/routeDuration";
import { calculateRouteTime } from "@/src/lib/algorithms/deliveryTime";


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


  // 1. Tri pristupa raspodeli i optimizaciji dostava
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

  const assignmentOptimization = optimizeCourierAssignments(
    warehouse,
    deliveries,
    courierCount,
    100,
    provider
  );

const relocateRoutes = assignmentOptimization.routes;

// Dodatno optimizujemo redosled obilaska svakog kurira.
console.log(
  "Pre 2-opt:",
  relocateRoutes.reduce((sum, route) => sum + route.totalDistance, 0)
);
const twoOptResults = relocateRoutes.map((courier) => {
const result = optimizeRouteTwoOpt(courier.route, 100, distance);


return {
    courierId: courier.courierId,
    deliveries: result.route.slice(1, -1),
    route: result.route,
    totalDistance: result.totalDistance,
    initialDistance: result.initialDistance,
    improvements: result.improvements,
  };
});

console.log(
  "Posle 2-opt:",
  twoOptResults.reduce((sum, route) => sum + route.totalDistance, 0)
);

const optimizedRoutes = twoOptResults;

const courierComparison = optimizedRoutes.map((optimizedCourier) => {
  const before = relocateRoutes.find(
    (courier) => courier.courierId === optimizedCourier.courierId
  );

  const distanceBefore = before?.totalDistance ?? 0;
  const distanceAfter = optimizedCourier.totalDistance;

  return {
    courierId: optimizedCourier.courierId,
    distanceBefore,
    distanceAfter,
    saved: distanceBefore - distanceAfter,
  };
});

const routeTimeResults =
  roadDurations && roadMatrixAvailable
    ? optimizedRoutes.map((courier) => {
        const drivingSeconds  = calculateRouteDuration(
          courier.route,
          allLocations,
          roadDurations!
        );

           return calculateRouteTime(
              courier.courierId,
              drivingSeconds,
              courier.deliveries.length
           );
      })
    : [];

    
console.table(
  routeTimeResults.map((route) => ({
    Kurir: route.courierId,
    "Vožnja (min)": route.drivingMinutes.toFixed(1),
    "Dostave (min)": route.serviceMinutes,
    "Ukupno (min)": route.totalMinutes.toFixed(1),
    "Ukupno (h:min)": `${Math.floor(
      route.totalMinutes / 60
    )}h ${Math.round(route.totalMinutes % 60)}min`,
  }))
);

const totalDrivingMinutes = routeTimeResults.reduce(
  (sum, route) => sum + route.drivingMinutes,
  0
);

const totalServiceMinutes = routeTimeResults.reduce(
  (sum, route) => sum + route.serviceMinutes,
  0
);

const totalFleetMinutes =
  totalDrivingMinutes + totalServiceMinutes;

console.log("Ukupno vreme vožnje:", totalDrivingMinutes.toFixed(1), "min");
console.log("Ukupno vreme dostava:", totalServiceMinutes, "min");
console.log("Ukupno radnih minuta flote:", totalFleetMinutes.toFixed(1));


console.table(
  routeTimeResults.map((route) => ({
    Kurir: route.courierId,
    "Vreme vožnje (min)": route.drivingMinutes.toFixed(1),
    "Vreme vožnje (h:min)": `${Math.floor(
      route.drivingMinutes / 60
    )}h ${Math.round(route.drivingMinutes % 60)}min`,
  }))
);

const totalDrivingSeconds = routeTimeResults.reduce(
  (sum, route) => sum + route.drivingMinutes * 60,
  0
);

console.log(
  "Ukupno vreme vožnje svih kurira (min):",
  (totalDrivingSeconds / 60).toFixed(1)
);


console.table(courierComparison);


const mapRoutes = await Promise.all(
  optimizedRoutes.map(async (courier) => {
    try {
      const roadCoordinates = await buildRoadRoute(courier.route);

      return {
        courierId: courier.courierId,
        coordinates: roadCoordinates,
      };
    } catch (error) {
      console.error(
        `Nije moguće dobiti putanju za kurira ${courier.courierId}:`,
        error
      );

      // Rezervna opcija: prava linija između lokacija.
      return {
        courierId: courier.courierId,
        coordinates: courier.route.map(
          (location) => [location.lat, location.lng] as [number, number]
        ),
      };
    }
  })
);

const relocateDistance = assignmentOptimization.optimizedDistance;

const optimizedDistance = optimizedRoutes.reduce(
  (sum, courier) => sum + courier.totalDistance,
  0
);

const twoOptSaved = relocateDistance - optimizedDistance;

const twoOptImprovements = twoOptResults.reduce(
  (sum, courier) => sum + courier.improvements,
  0
);


  // 2. Ukupne kilometraže za svaki pristup
  const balancedDistance = balancedRoutes.reduce(
    (sum, courier) => sum + courier.totalDistance,
    0
  );

  const geographicDistance = geographicRoutes.reduce(
    (sum, courier) => sum + courier.totalDistance,
    0
  );

  const initialRelocateDistance = assignmentOptimization.initialDistance;

  const relocateSaved =
    initialRelocateDistance - relocateDistance;

  const relocateSavedPercent =
    initialRelocateDistance > 0
      ? (relocateSaved / initialRelocateDistance) * 100
      : 0;

  const totalSavedVsBalanced = balancedDistance - optimizedDistance;

  const totalSavedVsBalancedPercent =
    balancedDistance > 0
      ? (totalSavedVsBalanced / balancedDistance) * 100
      : 0;

  const totalSaved = initialRelocateDistance - optimizedDistance;

  const totalSavedPercent =
    initialRelocateDistance > 0
      ? (totalSaved / initialRelocateDistance) * 100
      : 0;      

  const totalDeliveries = optimizedRoutes.reduce(
    (sum, courier) => sum + courier.deliveries.length,
    0
  );

  console.log("Relocate optimizedDistance:", relocateDistance);

  console.log(
    "Zbir relocateRoutes:",
    relocateRoutes.reduce((sum, route) => sum + route.totalDistance, 0)
  );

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

          <span className="rounded-full border border-emerald-800 bg-emerald-950 px-3 py-1 text-sm text-emerald-400">
            Demo okruženje
          </span>
        </header>

        {/* Glavne statistike */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">
              Optimizovana kilometraža
            </p>
            <p className="mt-2 text-3xl font-bold">
              {optimizedDistance.toFixed(2)} km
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
          </article>

          <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">
              Aktivni kuriri
            </p>
            <p className="mt-2 text-3xl font-bold">
              {optimizedRoutes.length}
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
              {assignmentOptimization.acceptedMoves}
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Relocate optimizacija
            </p>
          </article>
        </section>

        {/* Mapa */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">
              Mapa optimizovanih ruta
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Prikaz raspodele dostava i redosleda obilaska za svakog kurira.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-2">
            <Map 
                routes={optimizedRoutes}
                roadRoutes={mapRoutes}
               />
          </div>
        </section>

        {/* Pregled optimizovanih ruta po kuriru */}
        <CourierRouteCards
          couriers={optimizedRoutes}
          timeEstimates={routeTimeResults}
        />  

        {/* Poređenje algoritama */}
        <AlgorithmComparison
          roadMatrixAvailable={roadMatrixAvailable}
          balancedDistance={balancedDistance}
          geographicDistance={geographicDistance}
          optimizedDistance={optimizedDistance}
          relocateSaved={relocateSaved}
          totalSavedVsBalanced={totalSavedVsBalanced}
          totalSavedVsBalancedPercent={totalSavedVsBalancedPercent}
          twoOptSaved={twoOptSaved}
          twoOptImprovements={twoOptImprovements}
          twoOptResults={twoOptResults}
        />
        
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
