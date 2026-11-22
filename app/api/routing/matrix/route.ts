import { buildProviderMatrix, RoutingConfigurationError } from "@/src/lib/routing/server";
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

  const { provider, locations } = body as {
    provider?: unknown;
    locations?: unknown;
  };

  if (!isRoutingProvider(provider)) {
    return Response.json({ error: "Choose a supported routing provider." }, { status: 400 });
  }

  if (!isLocationArray(locations) || locations.length < 2) {
    return Response.json(
      { error: "Provide at least two locations with valid names and coordinates." },
      { status: 400 }
    );
  }

  if (locations.length > 50) {
    return Response.json(
      { error: "This app supports at most 50 locations in a routing matrix request." },
      { status: 400 }
    );
  }

  try {
    const matrix = await buildProviderMatrix(locations, provider);
    return Response.json(matrix);
  } catch (error) {
    const status = error instanceof RoutingConfigurationError ? 503 : 502;
    const message = error instanceof Error ? error.message : "Routing provider request failed.";
    return Response.json({ error: message }, { status });
  }
}
