import type { Location } from "@/src/data/mockData";


export type RoadRouteCoordinates = [number, number][];

export async function buildRoadRoute(
  route: Location[]
): Promise<RoadRouteCoordinates> {
  if (route.length < 2) {
    return route.map(
      (location) => [location.lat, location.lng] as [number, number]
    );
  }

  const OSRM_BASE_URL = process.env.NEXT_PUBLIC_OSRM_BASE_URL;
  console.log("OSRM_BASE_URL:", OSRM_BASE_URL);


  if (!OSRM_BASE_URL) {
    throw new Error("OSRM_BASE_URL not configured.");
  }

  // OSRM očekuje longitude,latitude, a ne latitude,longitude.
  const coordinates = route
    .map((location) => `${location.lng},${location.lat}`)
    .join(";");

  const url =
    `${OSRM_BASE_URL}/route/v1/driving/${coordinates}` +
    "?overview=full&geometries=geojson&steps=false";

  const response = await fetch(url, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`OSRM Route API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.code !== "Ok" || !data.routes?.[0]?.geometry?.coordinates) {
    throw new Error("OSRM failed to find a route.");
  }

  // GeoJSON vraća [longitude, latitude].
  // Leaflet očekuje [latitude, longitude].
  return data.routes[0].geometry.coordinates.map(
    ([lng, lat]: [number, number]) => [lat, lng] as [number, number]
  );
}
