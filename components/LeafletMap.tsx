
"use client";

import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { warehouse, deliveries } from "../src/data/mockData";


// Funkcija koja generiše SVG pin bilo koje boje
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


const redIcon = createColorIcon("#ef4444");  // Crvena za magacin
const blueIcon = createColorIcon("#3b82f6"); // Plava za dostave
// const greenIcon = createColorIcon("#10b981"); // Zelena za dostave

export default function LeafletMap() {

  return (
    <MapContainer
      center={[44.7866, 20.4489]}
      zoom={12}
      style={{ height: "600px", width: "100%" }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Marker position={[warehouse.lat, warehouse.lng]} icon={redIcon}>
        <Popup>{warehouse.name}</Popup>
      </Marker>

      {deliveries.map((delivery) => (
        <Marker 
        position={[delivery.lat, delivery.lng]} 
        key={delivery.id}
        icon={blueIcon}>
          <Popup>{delivery.name}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}