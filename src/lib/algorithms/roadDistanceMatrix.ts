import type { Location } from "@/src/data/mockData";

export interface RoadDistanceMatrix {
  distances: number[][];
  durations: number[][];
}

interface OSRMTableResponse {
  code: string;
  distances?: (number | null)[][];
  durations?: (number | null)[][];
}

const OSRM_BASE_URL = process.env.NEXT_PUBLIC_OSRM_BASE_URL;

export async function buildRoadDistanceMatrix(
  locations: Location[]
): Promise<RoadDistanceMatrix> {
  if (locations.length < 2) {
    throw new Error("Atleast 2 locations are required.");
  }

  if (!OSRM_BASE_URL) {
    throw new Error("OSRM_BASE_URL not configured.");
  }

  const coordinates = locations
    .map(({ lat, lng }) => `${lng},${lat}`)
    .join(";");

  const url =
    `${OSRM_BASE_URL}/table/v1/driving/${coordinates}` +
    "?annotations=distance,duration";

  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`OSRM request failed: HTTP ${response.status}`);
  }

  const data = (await response.json()) as OSRMTableResponse;

  if (
    data.code !== "Ok" ||
    !data.distances ||
    !data.durations
  ) {
    throw new Error(`OSRM did not return a distance matrix: ${data.code}`);
  }

  const distances = data.distances.map((row) =>
    row.map((distance) => {
      if (distance === null || !Number.isFinite(distance)) {
        throw new Error("No distance found between locations.");
      }

      return distance / 1000;
    })
  );

  const durations = data.durations.map((row) =>
    row.map((duration) => {
      if (duration === null || !Number.isFinite(duration)) {
        throw new Error("No travel time found between locations.");
      }

      return duration;
    })
  );

  return { distances, durations };
}
