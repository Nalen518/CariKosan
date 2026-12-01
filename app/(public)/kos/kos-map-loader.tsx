"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` on import, so the map renders in the browser only (Next lazy-loading guide).
export const KosMapLoader = dynamic(() => import("./kos-map"), {
  ssr: false,
  loading: () => (
    <div className="bg-placeholder grid h-[calc(100vh-137px)] min-h-[600px] place-items-center">
      <p className="text-ink-soft text-sm">Memuat peta…</p>
    </div>
  ),
});
