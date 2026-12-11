import { buildProviderMatrix, RoutingConfigurationError } from "@/src/lib/routing/server";
import { isLocationArray } from "@/src/lib/routing/validation";
import { MAX_SCENARIO_LOCATION_COUNT, selectRoutingProvider } from "@/src/lib/routing/providerSelection";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const { locations } = body as {
    locations?: unknown;
  };

  if (!isLocationArray(locations) || locations.length < 2) {
    return Response.json(
      { error: "Provide at least two locations with valid names and coordinates." },
      { status: 400 }
    );
  }

  if (locations.length > MAX_SCENARIO_LOCATION_COUNT) {
    return Response.json(
      { error: `This app supports at most ${MAX_SCENARIO_LOCATION_COUNT} total locations.` },
      { status: 400 }
    );
  }

  const provider = selectRoutingProvider(locations.length);

  try {
    const matrix = await buildProviderMatrix(locations, provider, request.signal);
    return Response.json({ ...matrix, provider });
  } catch (error) {
    const status = error instanceof RoutingConfigurationError ? 503 : 502;
    const details = error instanceof Error ? error.message : "Routing provider request failed.";
    const message = provider === "osrm-local"
      ? `Local OSRM failed for this scenario. Check that the OSRM Compose service is running, the loaded map covers these locations, and its limits allow the request. ${details}`
      : details;
    return Response.json({ error: message }, { status });
  }
}
