"use client";

import type { OptimizationMetric } from "@/src/lib/algorithms/twoOpt";

interface OptimizationSelectorProps {
  value: OptimizationMetric;
  onChange: (value: OptimizationMetric) => void;
  roadMatrixAvailable: boolean;
}

export default function OptimizationSelector({
  value,
  onChange,
  roadMatrixAvailable,
}: OptimizationSelectorProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-lg font-semibold">
        Optimization Criteria
      </h2>

      <p className="mt-1 text-sm text-slate-400">
        Select the criterion by which the delivery order will be optimized.
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          onClick={() => onChange("distance")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            value === "distance"
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          Shortest Distance
        </button>

        <button
          onClick={() => onChange("duration")}
          disabled={!roadMatrixAvailable}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            value === "duration"
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          Shortest Duration
        </button>
      </div>

      {!roadMatrixAvailable && (
        <p className="mt-3 text-xs text-amber-400">
          Optimization by duration is not available because the OSRM matrix is not loaded.
        </p>
      )}
    </section>
  );
}
