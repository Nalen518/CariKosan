"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";

// Listing detail "Lokasi" (FR-LST-05): one pin with the all-in price, OpenStreetMap tiles.
export default function LocationMap({
  lat,
  lng,
  label,
}: {
  lat: number;
  lng: number;
  label: string;
}) {
  const icon = L.divIcon({
    className: "",
    html: `<span class="bg-primary block -translate-x-1/2 -translate-y-full rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap text-white shadow-[0_8px_12px_rgb(15_23_42/0.08)]">${label}</span>`,
  });
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={16}
      scrollWheelZoom={false}
      className="size-full rounded-[12px]"
      aria-label="Peta lokasi kos"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[lat, lng]} icon={icon} interactive={false} />
    </MapContainer>
  );
}
