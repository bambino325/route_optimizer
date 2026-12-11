import type { Location } from "@/src/data/mockData";

export interface DeliveryScenario {
  warehouse: Location;
  deliveries: Location[];
  courierCount: number;
}

export type ScenarioInputMode = "import" | "map";