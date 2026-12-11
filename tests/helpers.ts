import type { Location } from "@/src/data/mockData";
import { calculateDistance } from "@/src/lib/algorithms/distance";

/** Deterministic pseudo-random generator, so failures are reproducible. */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export const warehouse: Location = {
  id: 0,
  name: "Warehouse",
  lat: 44.8168,
  lng: 20.4602,
};

export function randomDeliveries(count: number, random: () => number): Location[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Delivery ${index + 1}`,
    lat: 44.72 + random() * 0.16,
    lng: 20.35 + random() * 0.2,
  }));
}

export function symmetricMatrix(locations: Location[]): number[][] {
  return locations.map((from) => locations.map((to) => calculateDistance(from, to)));
}

/** Road networks are not symmetric (one-way streets), so A→B differs from B→A. */
export function asymmetricMatrix(locations: Location[], random: () => number): number[][] {
  return symmetricMatrix(locations).map((row) =>
    row.map((value) => value * (1 + random() * 0.6))
  );
}

export function referenceCost(
  route: Location[],
  locations: Location[],
  matrix: number[][]
): number {
  const index = new Map(locations.map((location, i) => [location.id, i]));
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    total += matrix[index.get(route[i].id)!][index.get(route[i + 1].id)!];
  }
  return total;
}
