import Map from "@/components/Map";
import { warehouse, deliveries } from "@/src/data/mockData";
import { calculateDistance } from "@/src/lib/algorithms/distance";
import { buildDistanceMatrix } from "@/src/lib/algorithms/distanceMatrix";

export default function Home() {

  const locations = [warehouse, ...deliveries];
  const distanceMatrix = buildDistanceMatrix(locations);

  console.log("Distance Matrix:", distanceMatrix);
  
  return (
    <main className="p-6">
      <h1 className="text-3xl font-bold mb-4">
        Logistics Route Optimizer
      </h1>

      <Map />
    </main>
  );
}