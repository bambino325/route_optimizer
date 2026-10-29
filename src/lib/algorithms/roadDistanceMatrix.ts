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

export async function buildRoadDistanceMatrix(
  locations: Location[]
): Promise<RoadDistanceMatrix> {
  if (locations.length < 2) {
    throw new Error("Potrebne su najmanje dve lokacije.");
  }

  const coordinates = locations
    .map(({ lat, lng }) => `${lng},${lat}`)
    .join(";");

  const url =
    `https://router.project-osrm.org/table/v1/driving/${coordinates}` +
    "?annotations=distance,duration";

  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`OSRM zahtev nije uspeo: HTTP ${response.status}`);
  }

  const data = (await response.json()) as OSRMTableResponse;

  if (
    data.code !== "Ok" ||
    !data.distances ||
    !data.durations
  ) {
    throw new Error(`OSRM nije vratio matricu: ${data.code}`);
  }

  const distances = data.distances.map((row) =>
    row.map((distance) => {
      if (distance === null || !Number.isFinite(distance)) {
        throw new Error("Nije pronađena putna ruta između lokacija.");
      }

      return distance / 1000;
    })
  );

  const durations = data.durations.map((row) =>
    row.map((duration) => {
      if (duration === null || !Number.isFinite(duration)) {
        throw new Error("Nije pronađeno vreme putovanja između lokacija.");
      }

      return duration;
    })
  );

  return { distances, durations };
}
