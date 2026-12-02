"use client";

import dynamic from "next/dynamic";

// Leaflet needs `window`, so the picker renders in the browser only.
export const LocationPickerLoader = dynamic(() => import("./location-picker"), {
  ssr: false,
  loading: () => <div className="bg-placeholder size-full rounded-[12px]" />,
});
