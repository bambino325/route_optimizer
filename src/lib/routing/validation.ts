import type { Location } from "@/src/data/mockData";

export function isLocation(value: unknown): value is Location {
  if (!value || typeof value !== "object") return false;

  const location = value as Partial<Location>;
  return (
    Number.isInteger(location.id) &&
    typeof location.name === "string" &&
    location.name.length > 0 &&
    typeof location.lat === "number" &&
    Number.isFinite(location.lat) &&
    location.lat >= -90 &&
    location.lat <= 90 &&
    typeof location.lng === "number" &&
    Number.isFinite(location.lng) &&
    location.lng >= -180 &&
    location.lng <= 180
  );
}

export function isLocationArray(value: unknown): value is Location[] {
  return Array.isArray(value) && value.every(isLocation);
}
