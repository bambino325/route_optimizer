import type { OptimizationMetric } from "@/src/lib/algorithms/twoOpt";

export function formatMetric(
  value: number,
  metric: OptimizationMetric
): string {
  if (metric === "duration") {
    return `${(value / 60).toFixed(1)} min`;
  }

  return `${value.toFixed(2)} km`;
}
