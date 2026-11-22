export type RoutingProvider = "osrm-demo" | "osrm-local";

export function isRoutingProvider(value: unknown): value is RoutingProvider {
  return value === "osrm-demo" || value === "osrm-local";
}

export function getRoutingProviderLabel(provider: RoutingProvider): string {
  return provider === "osrm-demo" ? "OSRM Demo" : "Local OSRM";
}
