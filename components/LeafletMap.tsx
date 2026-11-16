"use client";

import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { warehouse, deliveries } from "../src/data/mockData";
import type { Location } from "../src/data/mockData";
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
const blueIcon = createColorIcon("#3b82f6"); // Blue for deliveries
// const greenIcon = createColorIcon("#10b981"); // Green for deliveries



export default function LeafletMap({ routes, roadRoutes }: LeafletMapProps) {
  const [selectedCourierId, setSelectedCourierId] =
    useState<number | null>(null);

  const routeColors = [
    "#2563eb", // blue
    "#dc2626", // red
    "#16a34a", // green
    "#f59e0b",
    "#8b5cf6",
  ];

  return (
    <div>
      <MapContainer
        center={[44.7866, 20.4489]}
        zoom={12}
        style={{ height: "600px", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Warehouse */}
        <Marker
          position={[warehouse.lat, warehouse.lng]}
          icon={redIcon}
        >
          <Popup>{warehouse.name}</Popup>
        </Marker>

        
          {/* Numbered deliveries for each courier */}
          {routes.map((courier, courierIndex) => {
            // If a specific courier is selected, only show their markers.
            if (
              selectedCourierId !== null &&
              selectedCourierId !== courier.courierId
            ) {
              return null;
            }

            const color =
              routeColors[courierIndex % routeColors.length];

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



        {/* Road Routes */}
        {roadRoutes.map((roadRoute) => {
          if (
            selectedCourierId !== null &&
            selectedCourierId !== roadRoute.courierId
          ) {
            return null;
          }

          const color =
            routeColors[
              (roadRoute.courierId - 1) % routeColors.length
            ];

          return (
            <Polyline
              key={roadRoute.courierId}
              positions={roadRoute.coordinates}
              pathOptions={{
                color,
                weight: 5,
                opacity: 0.85,
              }}
            />
          );
        })}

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

        {routes.map((courier, index) => {
          const color = routeColors[index % routeColors.length];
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
                color: "inherit",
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
