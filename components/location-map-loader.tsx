"use client";

import dynamic from "next/dynamic";

// Leaflet needs `window`, so it renders in the browser only (Next lazy-loading guide).
export const LocationMapLoader = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => <div className="bg-placeholder size-full rounded-[12px]" />,
});
