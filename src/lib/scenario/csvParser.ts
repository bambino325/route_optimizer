import type { Location } from "@/src/data/mockData";
import type { DeliveryScenario } from "@/src/types/scenario";
import { MAX_SCENARIO_LOCATION_COUNT } from "@/src/lib/routing/providerSelection";

export interface CSVImportResult {
  scenario: DeliveryScenario;
  warnings: string[];
}

/**
 * Excel uses semicolons instead of commas in locales with a decimal comma,
 * such as Serbian. None of the supported headers contains a semicolon.
 */
function detectDelimiter(headerLine: string): "," | ";" {
  return headerLine.includes(";") ? ";" : ",";
}

function parseCoordinate(value: string): number {
  return Number(value.replace(",", "."));
}

function parseCSVLine(line: string, delimiter: "," | ";"): string[] {
  const result: string[] = [];

  let current = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (insideQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === delimiter && !insideQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());

  return result;
}

export function parseScenarioCSV(
  csvText: string,
  fallbackCourierCount: number
): CSVImportResult {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("CSV file must contain a header and at least one row.");
  }

  const delimiter = detectDelimiter(lines[0]);

  const headers = parseCSVLine(lines[0], delimiter).map((header) =>
    header.toLowerCase()
  );

  const requiredHeaders = [
    "type",
    "name",
    "latitude",
    "longitude",
  ];

  for (const header of requiredHeaders) {
    if (!headers.includes(header)) {
      throw new Error(`Missing required CSV column: ${header}`);
    }
  }

  const typeIndex = headers.indexOf("type");
  const nameIndex = headers.indexOf("name");
  const latitudeIndex = headers.indexOf("latitude");
  const longitudeIndex = headers.indexOf("longitude");
  const courierCountIndex = headers.indexOf("courier_count");

  let importedWarehouse: Location | null = null;
  const importedDeliveries: Location[] = [];

  let importedCourierCount: number | null = null;

  const warnings: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i], delimiter);

    const rowNumber = i + 1;

    const type = values[typeIndex]?.toLowerCase();
    const name = values[nameIndex];

    const rawLat = values[latitudeIndex];
    const rawLng = values[longitudeIndex];

    if (!rawLat || !rawLng) {
      throw new Error(
        `Row ${rowNumber}: latitude and longitude are required.`
      );
    }

    const lat = parseCoordinate(rawLat);
    const lng = parseCoordinate(rawLng);

    if (!name) {
      throw new Error(`Row ${rowNumber}: location name is missing.`);
    }

    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new Error(`Row ${rowNumber}: invalid latitude.`);
    }

    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new Error(`Row ${rowNumber}: invalid longitude.`);
    }

    if (type !== "warehouse" && type !== "delivery") {
      throw new Error(
        `Row ${rowNumber}: type must be warehouse or delivery.`
      );
    }

    if (type === "warehouse") {
      if (importedWarehouse) {
        throw new Error("CSV file can contain only one warehouse.");
      }

      importedWarehouse = {
        id: 0,
        name,
        lat,
        lng,
      };

      if (courierCountIndex !== -1) {
        const rawCourierCount = values[courierCountIndex];

        if (rawCourierCount) {
          const parsedCourierCount = Number(rawCourierCount);

          if (
            !Number.isInteger(parsedCourierCount) ||
            parsedCourierCount <= 0
          ) {
            throw new Error(
              `Row ${rowNumber}: courier_count must be a positive integer.`
            );
          }

          importedCourierCount = parsedCourierCount;
        }
      }
    } else {
      importedDeliveries.push({
        id: importedDeliveries.length + 1,
        name,
        lat,
        lng,
      });
    }
  }

  if (!importedWarehouse) {
    throw new Error("CSV file must contain a warehouse.");
  }

  if (importedDeliveries.length === 0) {
    throw new Error("CSV file must contain at least one delivery.");
  }

  if (importedDeliveries.length + 1 > MAX_SCENARIO_LOCATION_COUNT) {
    throw new Error(
      `A scenario can contain at most ${MAX_SCENARIO_LOCATION_COUNT} locations, including the warehouse.`
    );
  }

  const courierCount = importedCourierCount ?? fallbackCourierCount;

  if (courierCount > importedDeliveries.length) {
    warnings.push(
      "Courier count is greater than delivery count. Reduce the number of couriers before applying."
    );
  }

  return {
    scenario: {
      warehouse: importedWarehouse,
      deliveries: importedDeliveries,
      courierCount,
    },
    warnings,
  };
}
