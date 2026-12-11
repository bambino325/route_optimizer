import "server-only";

import type { Location } from "@/src/data/mockData";
import type { RoadDistanceMatrix } from "@/src/lib/algorithms/roadDistanceMatrix";
import type { RoadRouteCoordinates } from "@/src/lib/algorithms/roadRoute";
import type { RoutingProvider } from "./types";

const OSRM_DEMO_BASE_URL = "https://router.project-osrm.org";
const OSRM_DEMO_MIN_INTERVAL_MS = 1_100;
const OSRM_TIMEOUT_MS = 15_000;
const OSRM_DEMO_USER_AGENT = "Logistics-Route-Optimizer/0.1 (educational project)";

type DemoRequestLimiter = {
  queue: Promise<void>;
  lastRequestAt: number;
};

const routingGlobal = globalThis as typeof globalThis & {
  __routeOptimizerOsrmDemoLimiter?: DemoRequestLimiter;
};

function getDemoLimiter(): DemoRequestLimiter {
  routingGlobal.__routeOptimizerOsrmDemoLimiter ??= {
    queue: Promise.resolve(),
    lastRequestAt: 0,
  };

  return routingGlobal.__routeOptimizerOsrmDemoLimiter;
}

export class RoutingConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RoutingConfigurationError";
  }
}

function getBaseUrl(provider: RoutingProvider): string {
  if (provider === "osrm-demo") return OSRM_DEMO_BASE_URL;

  const baseUrl = process.env.OSRM_BASE_URL ?? process.env.NEXT_PUBLIC_OSRM_BASE_URL;
  if (!baseUrl) {
    throw new RoutingConfigurationError(
      "Local OSRM is selected, but OSRM_BASE_URL is not configured on the server."
    );
  }

  return baseUrl.replace(/\/$/, "");
}

/** Combines the caller's cancellation with the request timeout. */
function withTimeout(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(OSRM_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function fetchFromOsrm(
  url: string,
  provider: RoutingProvider,
  init: Omit<RequestInit, "signal">,
  signal?: AbortSignal
): Promise<Response> {
  if (provider === "osrm-local") {
    return fetch(url, { ...init, signal: withTimeout(signal) });
  }

  const limiter = getDemoLimiter();
  const previousRequest = limiter.queue;
  let releaseRequest!: () => void;
  limiter.queue = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });

  await previousRequest;

  try {
    // Do not spend a rate-limited slot on a request nobody is waiting for.
    signal?.throwIfAborted();

    const waitMs = Math.max(
      0,
      OSRM_DEMO_MIN_INTERVAL_MS - (Date.now() - limiter.lastRequestAt)
    );

    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      signal?.throwIfAborted();
    }

    limiter.lastRequestAt = Date.now();

    const headers = new Headers(init.headers);
    headers.set("User-Agent", OSRM_DEMO_USER_AGENT);

    return await fetch(url, {
      ...init,
      headers,
      signal: withTimeout(signal),
    });
  } finally {
    releaseRequest();
  }
}

function toCoordinateString(locations: Location[]): string {
  return locations.map(({ lat, lng }) => `${lng},${lat}`).join(";");
}

function assertMatrixShape(
  values: (number | null)[][] | undefined,
  size: number,
  label: string
): number[][] {
  if (!values || values.length !== size) {
    throw new Error(`OSRM returned an invalid ${label} matrix.`);
  }

  return values.map((row) => {
    if (row.length !== size) {
      throw new Error(`OSRM returned an invalid ${label} matrix.`);
    }

    return row.map((value) => {
      if (value === null || value === undefined || !Number.isFinite(value)) {
        throw new Error(`No ${label} was found between two locations.`);
      }

      return value;
    });
  });
}

async function readError(response: Response, provider: RoutingProvider): Promise<string> {
  const text = await response.text();

  try {
    const data = JSON.parse(text) as {
      message?: string;
      code?: string;
    };
    if (data.message) return `${provider === "osrm-demo" ? "OSRM Demo" : "Local OSRM"} request failed: ${data.message}`;
    if (data.code) return `${provider === "osrm-demo" ? "OSRM Demo" : "Local OSRM"} request failed: ${data.code}`;
  } catch {
    // Keep non-JSON error bodies out of the UI.
  }

  return `${provider === "osrm-demo" ? "OSRM Demo" : "Local OSRM"} request failed (HTTP ${response.status}).`;
}

export async function buildProviderMatrix(
  locations: Location[],
  provider: RoutingProvider,
  signal?: AbortSignal
): Promise<RoadDistanceMatrix> {
  if (locations.length < 2) {
    throw new Error("At least two locations are required to build a routing matrix.");
  }

  const url = provider === "osrm-demo"
    ? `${getBaseUrl(provider)}/table/v1/driving/${toCoordinateString(locations)}?annotations=distance,duration`
    : `${getBaseUrl(provider)}/table/v1/driving`;
  const request: RequestInit = provider === "osrm-demo"
    ? { cache: "no-store" }
    : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coordinates: locations.map(({ lat, lng }) => [lng, lat]),
          annotations: ["distance", "duration"],
        }),
        cache: "no-store",
      };
  const response = await fetchFromOsrm(url, provider, request, signal);

  if (!response.ok) throw new Error(await readError(response, provider));

  const data = (await response.json()) as {
    code?: string;
    distances?: (number | null)[][];
    durations?: (number | null)[][];
  };

  if (data.code !== "Ok") {
    throw new Error(`OSRM could not build the distance matrix (${data.code ?? "unknown error"}).`);
  }

  const distances = assertMatrixShape(data.distances, locations.length, "distance");
  const durations = assertMatrixShape(data.durations, locations.length, "duration");

  return {
    distances: distances.map((row) => row.map((meters) => meters / 1000)),
    durations,
  };
}

export async function buildProviderRoute(
  route: Location[],
  provider: RoutingProvider,
  signal?: AbortSignal
): Promise<RoadRouteCoordinates> {
  if (route.length < 2) {
    return route.map(({ lat, lng }) => [lat, lng]);
  }

  const url = provider === "osrm-demo"
    ? `${getBaseUrl(provider)}/route/v1/driving/${toCoordinateString(route)}?overview=full&geometries=geojson&steps=false`
    : `${getBaseUrl(provider)}/route/v1/driving`;
  const request: RequestInit = provider === "osrm-demo"
    ? { cache: "no-store" }
    : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coordinates: route.map(({ lat, lng }) => [lng, lat]),
          overview: "full",
          geometries: "geojson",
          steps: false,
        }),
        cache: "no-store",
      };
  const response = await fetchFromOsrm(url, provider, request, signal);

  if (!response.ok) throw new Error(await readError(response, provider));

  const data = (await response.json()) as {
    code?: string;
    routes?: { geometry?: { coordinates?: [number, number][] } }[];
  };
  const coordinates = data.routes?.[0]?.geometry?.coordinates;
  if (data.code !== "Ok" || !coordinates?.length) {
    throw new Error(`OSRM could not find a road route (${data.code ?? "unknown error"}).`);
  }

  return coordinates.map(([lng, lat]) => [lat, lng]);
}
