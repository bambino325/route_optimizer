import { describe, expect, it } from "vitest";
import type { Location } from "@/src/data/mockData";
import { optimizeRouteTwoOpt } from "@/src/lib/algorithms/twoOpt";
import {
  asymmetricMatrix,
  createRandom,
  randomDeliveries,
  referenceCost,
  symmetricMatrix,
  warehouse,
} from "./helpers";

/** Straightforward 2-opt that re-sums the full route for every candidate. */
function naiveTwoOpt(route: Location[], locations: Location[], matrix: number[][]) {
  let best = [...route];
  let bestCost = referenceCost(best, locations, matrix);
  let improved = true;

  for (let iteration = 0; improved && iteration < 100; iteration++) {
    improved = false;
    for (let i = 1; i < best.length - 2; i++) {
      for (let j = i + 1; j < best.length - 1; j++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];
        const cost = referenceCost(candidate, locations, matrix);
        if (cost < bestCost - 1e-9) {
          best = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
  }

  return { route: best, cost: bestCost };
}

describe("optimizeRouteTwoOpt", () => {
  for (const kind of ["symmetric", "asymmetric"] as const) {
    it(`matches the naive implementation on ${kind} matrices`, () => {
      for (let seed = 1; seed <= 15; seed++) {
        const random = createRandom(seed);
        const deliveries = randomDeliveries(4 + seed * 2, random);
        const locations = [warehouse, ...deliveries];
        const matrix =
          kind === "symmetric"
            ? symmetricMatrix(locations)
            : asymmetricMatrix(locations, random);
        const route = [warehouse, ...deliveries, warehouse];

        const expected = naiveTwoOpt(route, locations, matrix);
        const actual = optimizeRouteTwoOpt(route, 1, matrix, locations);

        expect(actual.route.map(({ id }) => id)).toEqual(expected.route.map(({ id }) => id));
        expect(actual.totalCost).toBeCloseTo(expected.cost, 6);
        expect(actual.totalCost).toBeCloseTo(
          referenceCost(actual.route, locations, matrix),
          6
        );
        expect(actual.totalCost).toBeLessThanOrEqual(actual.initialCost);
      }
    });
  }

  it("keeps every delivery and the warehouse at both ends, without mutating input", () => {
    const deliveries = randomDeliveries(30, createRandom(3));
    const locations = [warehouse, ...deliveries];
    const route = [warehouse, ...deliveries, warehouse];
    const before = [...route];

    const result = optimizeRouteTwoOpt(route, 4, symmetricMatrix(locations), locations);

    expect(route).toEqual(before);
    expect(result.courierId).toBe(4);
    expect(result.route[0]).toBe(warehouse);
    expect(result.route.at(-1)).toBe(warehouse);
    expect(result.deliveries.map(({ id }) => id).sort((a, b) => a - b)).toEqual(
      deliveries.map(({ id }) => id)
    );
  });

  it("handles routes with zero or one delivery", () => {
    const [delivery] = randomDeliveries(1, createRandom(1));
    const locations = [warehouse, delivery];
    const matrix = symmetricMatrix(locations);

    expect(optimizeRouteTwoOpt([warehouse, warehouse], 1, matrix, locations).totalCost).toBe(0);
    expect(
      optimizeRouteTwoOpt([warehouse, delivery, warehouse], 1, matrix, locations).improvements
    ).toBe(0);
  });

  it("rejects a route with a location missing from the matrix", () => {
    const deliveries = randomDeliveries(2, createRandom(1));
    const locations = [warehouse, deliveries[0]];
    expect(() =>
      optimizeRouteTwoOpt(
        [warehouse, ...deliveries, warehouse],
        1,
        symmetricMatrix(locations),
        locations
      )
    ).toThrow();
  });

  it("optimizes the largest supported single-courier scenario quickly", () => {
    const deliveries = randomDeliveries(499, createRandom(7));
    const locations = [warehouse, ...deliveries];
    const start = performance.now();
    optimizeRouteTwoOpt(
      [warehouse, ...deliveries, warehouse],
      1,
      symmetricMatrix(locations),
      locations
    );
    // Was several minutes before incremental deltas; generous limit for slow machines.
    expect(performance.now() - start).toBeLessThan(5_000);
  });
});
