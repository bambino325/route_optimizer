import { Location } from "@/src/data/mockData";
import { calculateDistance } from "./distance";

export function buildDistanceMatrix(locations: Location[]): number[][] {
  const matrix: number[][] = [];

  for (let i = 0; i < locations.length; i++) {
    matrix[i] = [];

    for (let j = 0; j < locations.length; j++) {
      matrix[i][j] = calculateDistance(locations[i], locations[j]);
    }
  }

  return matrix;
}