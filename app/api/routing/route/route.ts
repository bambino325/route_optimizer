import { buildProviderRoute, RoutingConfigurationError } from "@/src/lib/routing/server";
import { isRoutingProvider } from "@/src/lib/routing/types";
import { isLocationArray } from "@/src/lib/routing/validation";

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

  const { provider, route } = body as {
    provider?: unknown;
    route?: unknown;
  };

  if (!isRoutingProvider(provider)) {
    return Response.json({ error: "Choose a supported routing provider." }, { status: 400 });
  }

  if (!isLocationArray(route) || route.length < 2) {
    return Response.json(
      { error: "Provide at least two locations with valid names and coordinates." },
      { status: 400 }
    );
  }

  if (route.length > 50) {
    return Response.json(
      { error: "This app supports at most 50 waypoints in a route request." },
      { status: 400 }
    );
  }

  try {
    const coordinates = await buildProviderRoute(route, provider);
    return Response.json({ coordinates });
  } catch (error) {
    const status = error instanceof RoutingConfigurationError ? 503 : 502;
    const message = error instanceof Error ? error.message : "Routing provider request failed.";
    return Response.json({ error: message }, { status });
  }
}
