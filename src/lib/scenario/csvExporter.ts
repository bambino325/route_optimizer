import type { DeliveryScenario } from "@/src/types/scenario";

function escapeCSV(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function downloadScenarioCSV(scenario: DeliveryScenario) {
  const header =
    "type,name,latitude,longitude,courier_count";

  const warehouseRow = [
    "warehouse",
    escapeCSV(scenario.warehouse.name),
    scenario.warehouse.lat,
    scenario.warehouse.lng,
    scenario.courierCount,
  ].join(",");

  const deliveryRows = scenario.deliveries.map((delivery) =>
    [
      "delivery",
      escapeCSV(delivery.name),
      delivery.lat,
      delivery.lng,
      "",
    ].join(",")
  );

  const csvContent = [
    header,
    warehouseRow,
    ...deliveryRows,
  ].join("\n");

  const blob = new Blob(
    ["\uFEFF" + csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "logistics-scenario.csv";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}