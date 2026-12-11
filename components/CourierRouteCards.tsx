"use client";

import { useState } from "react";
import type { Location } from "@/src/data/mockData";
import type { RouteTimeEstimate } from "@/src/lib/algorithms/deliveryTime";

interface CourierSummary {
  courierId: number;
  deliveries: Location[];
  route: Location[];
  totalDistance: number;
}

interface CourierRouteCardsProps {
  couriers: CourierSummary[];
  timeEstimates: RouteTimeEstimate[];
}

function formatDuration(minutes: number): string {
  const totalMinutes = Math.round(minutes);
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;

  if (hours === 0) {
    return `${remainingMinutes} min`;
  }

  return `${hours} h ${remainingMinutes} min`;
}

export default function CourierRouteCards({
  couriers,
  timeEstimates,
}: CourierRouteCardsProps) {
  const [expandedCourierIds, setExpandedCourierIds] = useState<Set<number> | null>(null);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">
          Courier Delivery Plan
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          Distance includes the trip from the warehouse and back.
          Time is an estimate and includes driving and delivery processing (average 4 min).
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {couriers.map((courier) => {
          const expanded = expandedCourierIds === null || expandedCourierIds.has(courier.courierId);
          const time = timeEstimates.find(
            (estimate) => estimate.courierId === courier.courierId
          );

          return (
            <article
              key={courier.courierId}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    Courier {courier.courierId}
                  </h3>

                  <p className="mt-1 text-sm text-slate-400">
                    {courier.deliveries.length} deliveries
                  </p>
                </div>

                <p className="text-lg font-bold text-emerald-400">
                  {courier.totalDistance.toFixed(2)} km
                </p>
              </div>

              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`courier-route-${courier.courierId}`}
                onClick={() => setExpandedCourierIds((current) => {
                  const next = current === null
                    ? new Set(couriers.map((item) => item.courierId))
                    : new Set(current);
                  if (expanded) next.delete(courier.courierId);
                  else next.add(courier.courierId);
                  return next;
                })}
                className="mt-4 inline-flex items-center gap-2 rounded-md text-sm font-medium text-blue-300 hover:text-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span>{expanded ? "Hide route details" : "Show route details"}</span>
                <span aria-hidden="true" className={`transition-transform ${expanded ? "rotate-180" : ""}`}>⌄</span>
              </button>

              {expanded && <div id={`courier-route-${courier.courierId}`}>
              {time && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-slate-800/70 p-3">
                    <p className="text-xs text-slate-400">
                      Driving Time
                    </p>
                    <p className="mt-1 font-semibold">
                      {formatDuration(time.drivingMinutes)}
                    </p>
                  </div>

                  <div className="rounded-lg bg-slate-800/70 p-3">
                    <p className="text-xs text-slate-400">
                      Delivery Processing
                    </p>
                    <p className="mt-1 font-semibold">
                      {formatDuration(time.serviceMinutes)}
                    </p>
                  </div>

                  <div className="col-span-2 rounded-lg border border-blue-900 bg-blue-950/40 p-3">
                    <p className="text-xs text-blue-300">
                      Total Estimated Duration
                    </p>
                    <p className="mt-1 text-xl font-bold text-blue-300">
                      {formatDuration(time.totalMinutes)}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-5">
                <h4 className="mb-3 text-sm font-medium text-slate-300">
                  Route Order
                </h4>

                <ol className="space-y-3">
                  {courier.route.map((location, index) => {
                    const isWarehouse =
                      index === 0 ||
                      index === courier.route.length - 1;

                    return (
                      <li
                        key={`${courier.courierId}-${location.id}-${index}`}
                        className="flex items-start gap-3"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                            isWarehouse
                              ? "bg-slate-700 text-slate-200"
                              : "bg-blue-950 text-blue-300 ring-1 ring-blue-800"
                          }`}
                        >
                          {isWarehouse
                            ? index === 0
                              ? "S"
                              : "↩"
                            : index}
                        </span>

                        <span className="pt-1 text-sm text-slate-300">
                          {location.name}

                          {index === 0 && (
                            <span className="ml-2 text-xs text-slate-500">
                              Start
                            </span>
                          )}

                          {index === courier.route.length - 1 && (
                            <span className="ml-2 text-xs text-slate-500">
                              Return
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              </div>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
