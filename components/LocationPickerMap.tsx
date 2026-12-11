"use client";

import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { Location } from "@/src/data/mockData";

interface LocationPickerMapProps {
  warehouse: Location;
  deliveries: Location[];
  onAddDelivery: (lat: number, lng: number) => void;
  onMoveDelivery: (id: number, lat: number, lng: number) => void;
  onRemoveDelivery: (id: number) => void;
}

const warehouseIcon = L.divIcon({
  className: "",
  html: `<div style="
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ef4444;
    border: 3px solid white;
    box-shadow: 0 1px 5px rgba(0,0,0,0.5);
  "></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const deliveryIcon = L.divIcon({
  className: "",
  html: `<div style="
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #3b82f6;
    border: 3px solid white;
    box-shadow: 0 1px 5px rgba(0,0,0,0.5);
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function MapClickHandler({
  onAddDelivery,
}: {
  onAddDelivery: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    dblclick(event) {
      onAddDelivery(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export default function LocationPickerMap({
  warehouse,
  deliveries,
  onAddDelivery,
  onMoveDelivery,
  onRemoveDelivery,
}: LocationPickerMapProps) {
  return (
    <MapContainer
      center={[warehouse.lat, warehouse.lng]}
      zoom={13}
      scrollWheelZoom
      doubleClickZoom={false}
      style={{
        height: "500px",
        width: "100%",
        borderRadius: "8px",
      }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapClickHandler onAddDelivery={onAddDelivery} />

      <Marker
        position={[warehouse.lat, warehouse.lng]}
        icon={warehouseIcon}
      >
        <Popup>
          <strong>{warehouse.name}</strong>
          <br />
          Warehouse
        </Popup>
      </Marker>

      {deliveries.map((delivery, index) => (
        <Marker
          key={delivery.id}
          position={[delivery.lat, delivery.lng]}
          icon={deliveryIcon}
          draggable
          eventHandlers={{
            dragend(event) {
                const position = event.target.getLatLng();

                onMoveDelivery(
                delivery.id,
                position.lat,
                position.lng
                );
            },
            }}
        >
          <Popup>
            <strong>{delivery.name}</strong>
            <br />
            Delivery {index + 1}
            <br />
            <span>
              {delivery.lat.toFixed(5)}, {delivery.lng.toFixed(5)}
            </span>
            <br />
            <button
              type="button"
              onClick={() => onRemoveDelivery(delivery.id)}
              style={{
                marginTop: "8px",
                padding: "5px 9px",
                borderRadius: "5px",
                background: "#dc2626",
                color: "white",
                cursor: "pointer",
              }}
            >
              Remove location
            </button>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}