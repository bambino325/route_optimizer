import { describe, expect, it } from "vitest";
import {
  getDeliveryLimits,
  optimizeCourierAssignments,
  optimizeMultipleCouriers,
  optimizeMultipleCouriersGeographically,
  type CourierRoute,
} from "@/src/lib/algorithms/multiCourier";
import { optimizeCourierSwaps } from "@/src/lib/algorithms/swap";
import {
  asymmetricMatrix,
  createRandom,
  randomDeliveries,
  referenceCost,
  warehouse,
} from "./helpers";

function setup(deliveryCount: number, seed: number) {
  const random = createRandom(seed);
  const deliveries = randomDeliveries(deliveryCount, random);
  const locations = [warehouse, ...deliveries];
  const distances = asymmetricMatrix(locations, random);
  return { deliveries, locations, distances, provider: { locations, distances } };
}

function expectValidPlan(routes: CourierRoute[], deliveryCount: number) {
  for (const courier of routes) {
    expect(courier.route[0].id).toBe(warehouse.id);
    expect(courier.route.at(-1)!.id).toBe(warehouse.id);
    expect(courier.deliveries.map(({ id }) => id).sort()).toEqual(
      courier.route.slice(1, -1).map(({ id }) => id).sort()
    );
  }
  const ids = routes.flatMap((courier) => courier.route.slice(1, -1).map(({ id }) => id));
  expect(ids.sort((a, b) => a - b)).toEqual(
    Array.from({ length: deliveryCount }, (_, index) => index + 1)
  );
}

const cases = [
  [1, 1],
  [3, 3],
  [10, 3],
  [40, 5],
  [41, 4],
] as const;

describe("initial assignment", () => {
  it.each(cases)("assigns each of %i deliveries once to %i couriers", (count, couriers) => {
    const { deliveries, provider } = setup(count, 11);
    for (const assign of [optimizeMultipleCouriers, optimizeMultipleCouriersGeographically]) {
      const routes = assign(warehouse, deliveries, couriers, provider);
      expect(routes).toHaveLength(couriers);
      expectValidPlan(routes, count);
      expect(Math.max(...routes.map((route) => route.deliveries.length))).toBeLessThanOrEqual(
        Math.ceil(count / couriers)
      );
    }
  });

  it("rejects an invalid courier count", () => {
    const { deliveries } = setup(3, 1);
    expect(() => optimizeMultipleCouriers(warehouse, deliveries, 0)).toThrow();
    expect(() => optimizeMultipleCouriersGeographically(warehouse, deliveries, 1.5)).toThrow();
  });
});

describe("relocate and swap", () => {
  it.each(cases)("keep the plan valid and never increase cost (%i / %i)", (count, couriers) => {
    for (let seed = 1; seed <= 5; seed++) {
      const { deliveries, locations, distances, provider } = setup(count, seed);
      const initial = optimizeMultipleCouriersGeographically(
        warehouse,
        deliveries,
        couriers,
        provider
      );
      const total = (routes: CourierRoute[]) =>
        routes.reduce((sum, c) => sum + referenceCost(c.route, locations, distances), 0);

      const relocated = optimizeCourierAssignments(initial, locations, distances, distances);
      expectValidPlan(relocated.routes, count);
      expect(relocated.optimizedCost).toBeLessThanOrEqual(relocated.initialCost + 1e-9);
      expect(relocated.optimizedCost).toBeCloseTo(total(relocated.routes), 6);

      const limits = getDeliveryLimits(count, couriers);
      for (const { deliveries: assigned } of relocated.routes) {
        expect(assigned.length).toBeLessThanOrEqual(limits.max);
        expect(assigned.length).toBeGreaterThanOrEqual(limits.min);
      }

      const swapped = optimizeCourierSwaps(relocated.routes, locations, distances, distances);
      expectValidPlan(swapped.routes, count);
      expect(swapped.optimizedCost).toBeLessThanOrEqual(swapped.initialCost + 1e-9);
      expect(swapped.optimizedCost).toBeCloseTo(total(swapped.routes), 6);
    }
  });

  it("can relocate when deliveries divide evenly between couriers", () => {
    const { deliveries, locations, distances, provider } = setup(40, 2);
    const initial = optimizeMultipleCouriersGeographically(warehouse, deliveries, 5, provider);
    expect(initial.every((route) => route.deliveries.length === 8)).toBe(true);

    const result = optimizeCourierAssignments(initial, locations, distances, distances);
    expect(result.acceptedMoves).toBeGreaterThan(0);
  });

  it("limits how far a courier may deviate from an even split", () => {
    expect(getDeliveryLimits(10, 3)).toEqual({ min: 2, max: 5 });
    expect(getDeliveryLimits(100, 5)).toEqual({ min: 18, max: 22 });
    expect(getDeliveryLimits(499, 10)).toEqual({ min: 44, max: 55 });
    expect(getDeliveryLimits(3, 3)).toEqual({ min: 1, max: 2 });
  });
});
