"use client";

import { useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { CourierRoute } from "@/src/lib/algorithms/multiCourier";

type RoadMapRoute = {
  courierId: number;
  coordinates: [number, number][];
};

interface LeafletMapProps {
  routes: CourierRoute[];
  roadRoutes: RoadMapRoute[];
  }

// Function to create a custom colored icon for the warehouse and delivery locations
const createColorIcon = (color: string) => {
  return L.divIcon({
    className: "custom-svg-marker",
    html: `
      <svg width="30" height="42" viewBox="0 0 24 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0px 3px 3px rgba(0,0,0,0.4));">
        <path d="M12 0C5.37 0 0 5.37 0 12C0 21 12 36 12 36C12 36 24 21 24 12C24 5.37 18.63 0 12 0Z" fill="${color}"/>
        <circle cx="12" cy="12" r="5" fill="white"/>
      </svg>
    `,
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -38],
  });
};


function createNumberedIcon(number: number, color: string) {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: ${color};
        border: 2px solid white;
        box-shadow: 0 1px 5px rgba(0,0,0,0.5);
        color: white;
        font-weight: bold;
        font-size: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        ${number}
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}



const redIcon = createColorIcon("#ef4444");  // Red for warehouse
const routeColors = [
  "#2563eb", "#dc2626", "#16a34a", "#f59e0b", "#8b5cf6", "#0891b2",
  "#db2777", "#65a30d", "#ea580c", "#475569", "#0f766e", "#a16207",
];

function getCourierColor(courierId: number): string {
  const index = courierId - 1;
  // Past the palette, spread hues by the golden angle so neighbours differ.
  return routeColors[index] ?? `hsl(${Math.round((index * 137.5) % 360)} 65% 42%)`;
}

function RoadRouteLines({
  roadRoutes,
  selectedCourierId,
}: {
  roadRoutes: RoadMapRoute[];
  selectedCourierId: number | null;
}) {
  const map = useMap();
  const [zoomRevision, setZoomRevision] = useState(0);
  useMapEvents({ zoomend: () => setZoomRevision((current) => current + 1) });

  const routesByCourier = useMemo(
    () => [...roadRoutes].sort((a, b) => a.courierId - b.courierId),
    [roadRoutes]
  );

  const zoom = map.getZoom();
  void zoomRevision;

  function offsetCoordinates(coordinates: [number, number][], offset: number): L.LatLng[] {
    const points = coordinates.map(([lat, lng]) => map.project([lat, lng], zoom));
    return points.map((point, index) => {
      const normals: L.Point[] = [];
      for (const segmentIndex of [index - 1, index]) {
        if (segmentIndex < 0 || segmentIndex >= points.length - 1) continue;
        let dx = points[segmentIndex + 1].x - points[segmentIndex].x;
        let dy = points[segmentIndex + 1].y - points[segmentIndex].y;

        // Use a canonical direction so reverse-travel routes offset to the same side.
        const start = points[segmentIndex];
        const end = points[segmentIndex + 1];
        if (start.x > end.x || (start.x === end.x && start.y > end.y)) {
          dx = -dx;
          dy = -dy;
        }

        const length = Math.hypot(dx, dy);
        if (length > 0) normals.push(new L.Point(-dy / length, dx / length));
      }

      const averageNormal = normals.length
        ? normals.reduce((sum, value) => sum.add(value), new L.Point(0, 0)).divideBy(normals.length)
        : new L.Point(0, 0);
      const normalLength = Math.hypot(averageNormal.x, averageNormal.y);
      const normal = normalLength > 0
        ? averageNormal.divideBy(normalLength)
        : new L.Point(0, 0);
      return map.unproject(point.add(normal.multiplyBy(offset)), zoom);
    });
  }

  return <>
    {routesByCourier.map((roadRoute, index) => {
      if (selectedCourierId !== null && selectedCourierId !== roadRoute.courierId) return null;
      const centeredIndex = index - (routesByCourier.length - 1) / 2;
      const color = getCourierColor(roadRoute.courierId);
      return (
        <Polyline
          key={roadRoute.courierId}
          positions={offsetCoordinates(roadRoute.coordinates, centeredIndex * 6)}
          pathOptions={{ color, weight: 5, opacity: 0.9, lineCap: "round", lineJoin: "round" }}
        />
      );
    })}
  </>;
}

export default function LeafletMap({ routes, roadRoutes }: LeafletMapProps) {
  const [selectedCourierId, setSelectedCourierId] = useState<number | null>(null);
  const warehouseLocation = routes[0]?.route[0];

  // Only used when the map is created; the dashboard remounts it per scenario.
  const bounds = L.latLngBounds(
    routes.flatMap((courier) =>
      courier.route.map(({ lat, lng }) => [lat, lng] as [number, number])
    )
  );

  return (
    <div>
      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [40, 40], maxZoom: 15 }}
        style={{ height: "600px", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Warehouse */}
        <Marker
          position={warehouseLocation ? [warehouseLocation.lat, warehouseLocation.lng] : [44.8168, 20.4602]}
          icon={redIcon}
        >
          <Popup>{warehouseLocation?.name ?? "Warehouse"}</Popup>
        </Marker>

        
          {/* Numbered deliveries for each courier */}
          {routes.map((courier) => {
            // If a specific courier is selected, only show their markers.
            if (
              selectedCourierId !== null &&
              selectedCourierId !== courier.courierId
            ) {
              return null;
            }

            const color = getCourierColor(courier.courierId);

            // First and last elements are the warehouse.
            // Between them are the addresses that the courier visits.
            const deliveryStops = courier.route.slice(1, -1);

            return deliveryStops.map((location, stopIndex) => (
              <Marker
                key={`${courier.courierId}-${location.id}`}
                position={[location.lat, location.lng]}
                icon={createNumberedIcon(stopIndex + 1, color)}
              >
                <Popup>
                  <strong>Courier {courier.courierId}</strong>
                  <br />
                  Delivery number {stopIndex + 1}
                  <br />
                  {location.name}
                </Popup>
              </Marker>
            ));
          })}



        <RoadRouteLines roadRoutes={roadRoutes} selectedCourierId={selectedCourierId} />

      </MapContainer>

      {/* Legend and Courier Selection */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px",
          alignItems: "center",
          padding: "16px 0",
        }}
      >
        <button
          onClick={() => setSelectedCourierId(null)}
          style={{
            padding: "8px 12px",
            borderRadius: "6px",
            border: "1px solid #888",
            cursor: "pointer",
            fontWeight: selectedCourierId === null ? "bold" : "normal",
          }}
        >
          All Couriers
        </button>

        {routes.map((courier) => {
          const color = getCourierColor(courier.courierId);
          const isSelected =
            selectedCourierId === courier.courierId;

          return (
            <button
              key={courier.courierId}
              onClick={() =>
                setSelectedCourierId(
                  isSelected ? null : courier.courierId
                )
              }
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 12px",
                borderRadius: "6px",
                border: isSelected
                  ? `2px solid ${color}`
                  : "1px solid #888",
                background: isSelected ? "#f3f4f6" : "transparent",
                color: isSelected ? "#111827" : "inherit",
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: "22px",
                  height: "5px",
                  borderRadius: "3px",
                  background: color,
                }}
              />

              <span>
                Courier {courier.courierId}
                {" · "}
                {courier.deliveries.length} deliveries
                {" · "}
                {courier.totalDistance.toFixed(2)} km
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
