import Map from "@/components/Map";

export default function Home() {
  return (
    <main className="p-6">
      <h1 className="text-3xl font-bold mb-4">
        Logistics Route Optimizer
      </h1>

      <Map />
    </main>
  );
}