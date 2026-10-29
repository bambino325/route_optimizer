export const SERVICE_TIME_PER_DELIVERY_MINUTES = 4;

export interface RouteTimeEstimate {
  courierId: number;
  drivingMinutes: number;
  serviceMinutes: number;
  totalMinutes: number;
}

export function calculateRouteTime(
  courierId: number,
  drivingSeconds: number,
  deliveryCount: number
): RouteTimeEstimate {
  const drivingMinutes = drivingSeconds / 60;

  const serviceMinutes =
    deliveryCount * SERVICE_TIME_PER_DELIVERY_MINUTES;

  return {
    courierId,
    drivingMinutes,
    serviceMinutes,
    totalMinutes: drivingMinutes + serviceMinutes,
  };
}
