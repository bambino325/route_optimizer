
import OptimizationDashboard from "@/components/OptimizationDashboard";

import { warehouse, deliveries } from "@/src/data/mockData";

import type { DeliveryScenario } from "@/src/types/scenario";


export default function Home() {
  const demoScenario: DeliveryScenario = {
    warehouse,
    deliveries,
    courierCount: 3,
  };

  const initialScenario: DeliveryScenario = {
    warehouse,
    deliveries,
    courierCount: 3,
  };

  return (
    <main className="min-h-screen bg-[#0b1120] px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1600px] space-y-8">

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
                Route Planning and Optimization
              </p>
            </div>
          </div>
        </header>

        <OptimizationDashboard
          initialScenario={initialScenario}
          demoScenario={demoScenario}
        />

      </div>
    </main>
  );
}
