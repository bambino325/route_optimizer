import type { Location } from "@/src/data/mockData";

/**
 * Računa procenjeno vreme vožnje duž zadate rute.
 * durations matrica sadrži vremena u sekundama.
 */
export function calculateRouteDuration(
  route: Location[],
  locations: Location[],
  durations: number[][]
): number {
  let totalDuration = 0;

  for (let i = 0; i < route.length - 1; i++) {
    const fromIndex = locations.findIndex(
      (location) => location.id === route[i].id
    );

    const toIndex = locations.findIndex(
      (location) => location.id === route[i + 1].id
    );

    if (fromIndex === -1 || toIndex === -1) {
      throw new Error("Lokacija iz rute nije pronađena u matrici.");
    }

    totalDuration += durations[fromIndex][toIndex];
  }

  return totalDuration;
}
