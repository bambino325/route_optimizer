import { describe, expect, it } from "vitest";
import { parseScenarioCSV } from "@/src/lib/scenario/csvParser";
import { CSV_TEMPLATE } from "@/src/lib/scenario/csvTemplate";

const header = "type,name,latitude,longitude,courier_count";

describe("parseScenarioCSV", () => {
  it("parses the downloadable template", () => {
    const { scenario, warnings } = parseScenarioCSV(CSV_TEMPLATE, 1);
    expect(scenario.deliveries).toHaveLength(10);
    expect(scenario.courierCount).toBe(3);
    expect(warnings).toEqual([]);
  });

  it("handles a BOM, CRLF, quoted commas and escaped quotes", () => {
    const { scenario } = parseScenarioCSV(
      `﻿${header}\r\nwarehouse,"Main, ""A""",44.8,20.4,2\r\ndelivery,X,44.1,20.1,\r\n`,
      1
    );
    expect(scenario.warehouse.name).toBe('Main, "A"');
    expect(scenario.courierCount).toBe(2);
  });

  it("parses semicolon files with decimal commas, as saved by Excel in Serbian locale", () => {
    const { scenario } = parseScenarioCSV(
      `${header.replaceAll(",", ";")}\nwarehouse;Skladište;44,8168;20,4602;2\ndelivery;Zemun; 44,8432;20,4014;\n`,
      1
    );
    expect(scenario.warehouse).toMatchObject({ name: "Skladište", lat: 44.8168, lng: 20.4602 });
    expect(scenario.deliveries[0]).toMatchObject({ lat: 44.8432, lng: 20.4014 });
    expect(scenario.courierCount).toBe(2);
  });

  it("parses semicolon files with decimal points", () => {
    const { scenario } = parseScenarioCSV(
      "type;name;latitude;longitude\nwarehouse;W;44.8;20.4\ndelivery;A, B;44.1;20.1",
      3
    );
    expect(scenario.deliveries[0]).toMatchObject({ name: "A, B", lat: 44.1 });
    expect(scenario.courierCount).toBe(3);
  });

  it.each([
    ["missing column", "type,name,latitude\nwarehouse,W,44", /longitude/],
    ["no warehouse", `${header}\ndelivery,A,44,20,`, /warehouse/],
    ["no deliveries", `${header}\nwarehouse,W,44,20,1`, /delivery/],
    ["two warehouses", `${header}\nwarehouse,W,44,20,1\nwarehouse,V,44,20,1`, /only one/],
    ["bad latitude", `${header}\nwarehouse,W,94,20,1`, /Row 2: invalid latitude/],
    ["bad courier count", `${header}\nwarehouse,W,44,20,0`, /courier_count/],
    ["unknown type", `${header}\nstore,W,44,20,1`, /type must be/],
  ])("rejects %s", (_label, csv, message) => {
    expect(() => parseScenarioCSV(csv, 1)).toThrow(message);
  });

  it("rejects more than 500 total locations", () => {
    const rows = Array.from({ length: 500 }, (_, i) => `delivery,D${i},44.1,20.1,`);
    expect(() =>
      parseScenarioCSV([header, "warehouse,W,44,20,1", ...rows].join("\n"), 1)
    ).toThrow(/at most 500/);
  });
});
