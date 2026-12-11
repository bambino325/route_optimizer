import { buildProviderRoute, RoutingConfigurationError } from "@/src/lib/routing/server";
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

  const { scenarioLocationCount, route } = body as {
    scenarioLocationCount?: unknown;
    route?: unknown;
  };

  if (!isLocationArray(route) || route.length < 2) {
    return Response.json(
      { error: "Provide at least two locations with valid names and coordinates." },
      { status: 400 }
    );
  }

  if (
    !Number.isInteger(scenarioLocationCount) ||
    (scenarioLocationCount as number) < 2 ||
    (scenarioLocationCount as number) > MAX_SCENARIO_LOCATION_COUNT
  ) {
    return Response.json(
      { error: `Scenario size must be between 2 and ${MAX_SCENARIO_LOCATION_COUNT} locations.` },
      { status: 400 }
    );
  }

  if (route.length > (scenarioLocationCount as number) + 1) {
    return Response.json(
      { error: "Route contains more waypoints than its scenario allows." },
      { status: 400 }
    );
  }

  const validatedScenarioLocationCount = scenarioLocationCount as number;
  const provider = selectRoutingProvider(validatedScenarioLocationCount);

  try {
    const coordinates = await buildProviderRoute(route, provider, request.signal);
    return Response.json({ coordinates });
  } catch (error) {
    const status = error instanceof RoutingConfigurationError ? 503 : 502;
    const details = error instanceof Error ? error.message : "Routing provider request failed.";
    const message = provider === "osrm-local"
      ? `Local OSRM failed for this scenario. Check that the OSRM Compose service is running, the loaded map covers these locations, and its limits allow the request. ${details}`
      : details;
    return Response.json({ error: message }, { status });
  }
}
