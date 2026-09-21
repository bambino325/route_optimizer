import { Location } from "@/src/data/mockData";

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => {
  return (degrees * Math.PI) / 180;
};

export function calculateDistance(from: Location, to: Location): number {
  const lat1 = toRadians(from.lat);
  const lon1 = toRadians(from.lng);
  const lat2 = toRadians(to.lat);
  const lon2 = toRadians(to.lng);

  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}