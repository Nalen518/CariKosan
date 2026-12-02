"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";

// Owner listing editor: click the map to set the kos location (OWN-02/04 `location`).
const UGM: [number, number] = [-7.77, 110.3776];

const pin = L.divIcon({
  className: "",
  html: '<span class="bg-primary block size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"></span>',
});

function ClickToSet({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click: (e) =>
      onPick({
        lat: Math.round(e.latlng.lat * 1e6) / 1e6,
        lng: Math.round(e.latlng.lng * 1e6) / 1e6,
      }),
  });
  return null;
}

export default function LocationPicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number } | null;
  onChange: (p: { lat: number; lng: number }) => void;
}) {
  return (
    <MapContainer
      center={value ? [value.lat, value.lng] : UGM}
      zoom={value ? 17 : 15}
      scrollWheelZoom={false}
      className="size-full rounded-[12px]"
      aria-label="Peta, klik untuk menandai lokasi kos"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickToSet onPick={onChange} />
      {value && <Marker position={[value.lat, value.lng]} icon={pin} />}
    </MapContainer>
  );
}
