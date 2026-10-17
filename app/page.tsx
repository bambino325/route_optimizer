import Map from "@/components/Map";
import { warehouse, deliveries } from "@/src/data/mockData";
import { calculateDistance } from "@/src/lib/algorithms/distance";
import { buildDistanceMatrix } from "@/src/lib/algorithms/distanceMatrix";
import { nearestNeighbor } from "@/src/lib/algorithms/nearestNeighbor";
import { compareRoutes } from "@/src/lib/algorithms/routeComparison";
import {
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  optimizeCourierAssignments,
} from "@/src/lib/algorithms/multiCourier";

export default function Home() {

  const locations = [warehouse, ...deliveries];
  const distanceMatrix = buildDistanceMatrix(locations);
  const result = nearestNeighbor(locations, distanceMatrix);
  //const courierRoutes = optimizeMultipleCouriers(warehouse, deliveries, 3);
  //const totalDistance = courierRoutes.reduce((sum, route) => sum + route.totalDistance, 0);

  const balancedRoutes = optimizeMultipleCouriers(
      warehouse,
      deliveries,
      3
    );

    const courierRoutes = optimizeMultipleCouriersGeographically(
      warehouse,
      deliveries,
      3
    );

    const balancedTotalDistance = balancedRoutes.reduce(
      (sum, courier) => sum + courier.totalDistance,
      0
    );

    const geographicTotalDistance = courierRoutes.reduce(
      (sum, courier) => sum + courier.totalDistance,
      0
    );


  const comparison = compareRoutes(warehouse, deliveries, result.route);

  console.log("Optimized Route:", result.route.map(loc => loc.name));
  console.log("Total Distance:", result.totalDistance.toFixed(2), "km");
  console.log("Distance Saved:", comparison.distanceSaved.toFixed(2), "km");
  console.log("Savings Percentage:", comparison.savingsPercentage.toFixed(2), "%");

  const assignmentOptimization = optimizeCourierAssignments(
    warehouse,
    deliveries,
    3
  );

console.log("Početna kilometraža:",
  assignmentOptimization.initialDistance.toFixed(2), "km");

console.log("Kilometraža nakon relocate optimizacije:",
  assignmentOptimization.optimizedDistance.toFixed(2), "km");

console.log("Prihvaćena premeštanja:",
  assignmentOptimization.acceptedMoves);
 
return (
  <main style={{ padding: "24px" }}>
    <h1>Logistics Route Optimizer</h1>

    <section
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: "16px",
        margin: "24px 0",
      }}
    >
      <article>
        <h3>Početna ruta</h3>
        <p>{comparison.initialDistance.toFixed(2)} km</p>
      </article>

      <article>
        <h3>Optimizovana ruta</h3>
        <p>{comparison.optimizedDistance.toFixed(2)} km</p>
      </article>

      <article>
        <h3>Ušteda</h3>
        <p>
          {comparison.distanceSaved.toFixed(2)} km (
          {comparison.savingsPercentage.toFixed(1)}%)
        </p>
      </article>
    </section>

    <h2>Optimizovana ruta na mapi</h2>

    <Map routes={courierRoutes} />

    {/* NOVI DEO: počinje prikaz ruta kurira */}
    <section style={{ marginTop: "32px" }}>
      <h2>Rute kurira</h2>

      {courierRoutes.map((courier) => (
        <article
          key={courier.courierId}
          style={{
            marginBottom: "16px",
            padding: "16px",
            border: "1px solid #ccc",
            borderRadius: "8px",
          }}
        >
          <h3>Kurir {courier.courierId}</h3>

          <p>
            Broj dostava: {courier.deliveries.length}
          </p>

          <p>
            Ukupna udaljenost:{" "}
            {courier.totalDistance.toFixed(2)} km
          </p>

          <p>Redosled obilaska:</p>

          <ol>
            {courier.route.map((location, index) => (
              <li key={`${location.id}-${index}`}>
                {location.name}
              </li>
            ))}
          </ol>
        </article>
      ))}

      {/* <h3>
        Ukupna udaljenost svih kurira:{" "}
        {totalDistance.toFixed(2)} km
      </h3> */}
  
<section className="mt-8 space-y-6">
  <div>
    <h2 className="text-2xl font-bold">
      Poređenje raspodele dostava
    </h2>
    <p className="mt-1 text-gray-600">
      Poređenje stare i geografske raspodele za isti skup dostava.
    </p>
  </div>

  {/* Ukupni rezultati */}
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div className="rounded-xl border p-4">
      <p className="text-sm text-gray-500">Stara raspodela</p>
      <p className="mt-1 text-2xl font-bold">
        {balancedTotalDistance.toFixed(2)} km
      </p>
    </div>

    <div className="rounded-xl border p-4">
      <p className="text-sm text-gray-500">Geografska raspodela</p>
      <p className="mt-1 text-2xl font-bold text-green-600">
        {geographicTotalDistance.toFixed(2)} km
      </p>
    </div>

    <div className="rounded-xl border p-4">
      <p className="text-sm text-gray-500">Smanjenje udaljenosti</p>
      <p className="mt-1 text-2xl font-bold">
        {(
          balancedTotalDistance - geographicTotalDistance
        ).toFixed(2)} km
      </p>
      <p className="mt-1 text-sm text-gray-500">
        {balancedTotalDistance > 0
          ? (
              ((balancedTotalDistance - geographicTotalDistance) /
                balancedTotalDistance) *
              100
            ).toFixed(2)
          : "0.00"}
        % uštede
      </p>
    </div>
  </div>

  {/* Stara raspodela */}
  <div className="space-y-3">
    <h3 className="text-xl font-semibold">
      1. Stara raspodela — približno jednak broj dostava
    </h3>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {balancedRoutes.map((courier) => (
        <div
          key={courier.courierId}
          className="rounded-xl border p-4"
        >
          <h4 className="font-semibold">
            Kurir {courier.courierId}
          </h4>

          <p className="mt-2 text-sm text-gray-600">
            Broj dostava: {courier.deliveries.length}
          </p>

          <p className="mt-1 text-lg font-bold">
            {courier.totalDistance.toFixed(2)} km
          </p>

          <div className="mt-3">
            <p className="text-sm font-medium">
              Redosled obilaska
            </p>
            <p className="mt-1 text-sm leading-6 text-gray-600">
              {courier.route
                .slice(1, -1)
                .map((location) => location.name)
                .join(" → ") || "Nema dodeljenih dostava"}
            </p>
          </div>
        </div>
      ))}
    </div>
  </div>

  {/* Geografska raspodela */}
  <div className="space-y-3">
    <h3 className="text-xl font-semibold">
      2. Geografska raspodela
    </h3>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {courierRoutes.map((courier) => (
        <div
          key={courier.courierId}
          className="rounded-xl border border-green-200 p-4"
        >
          <h4 className="font-semibold">
            Kurir {courier.courierId}
          </h4>

          <p className="mt-2 text-sm text-gray-600">
            Broj dostava: {courier.deliveries.length}
          </p>

          <p className="mt-1 text-lg font-bold text-green-600">
            {courier.totalDistance.toFixed(2)} km
          </p>

          <div className="mt-3">
            <p className="text-sm font-medium">
              Redosled obilaska
            </p>
            <p className="mt-1 text-sm leading-6 text-gray-600">
              {courier.route
                .slice(1, -1)
                .map((location) => location.name)
                .join(" → ") || "Nema dodeljenih dostava"}
            </p>
          </div>
        </div>
      ))}
    </div>
  </div>
</section>
  </section>
    {/* NOVI DEO: završava se prikaz ruta kurira */}
  </main>
);

}
 