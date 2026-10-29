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

  // OSRM očekuje longitude,latitude, a ne latitude,longitude.
  const coordinates = route
    .map((location) => `${location.lng},${location.lat}`)
    .join(";");

  const url =
    `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
    "?overview=full&geometries=geojson&steps=false";

  const response = await fetch(url, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`OSRM Route API greška: ${response.status}`);
  }

  const data = await response.json();

  if (data.code !== "Ok" || !data.routes?.[0]?.geometry?.coordinates) {
    throw new Error("OSRM nije uspeo da pronađe putanju.");
  }

  // GeoJSON vraća [longitude, latitude].
  // Leaflet očekuje [latitude, longitude].
  return data.routes[0].geometry.coordinates.map(
    ([lng, lat]: [number, number]) => [lat, lng] as [number, number]
  );
}
