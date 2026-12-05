"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` on import, so the map renders in the browser only (Next lazy-loading guide).
export const KosMapLoader = dynamic(() => import("./kos-map"), {
  ssr: false,
  loading: () => (
    <div className="bg-placeholder grid h-[55vh] place-items-center lg:h-[calc(100vh-137px)] lg:min-h-[600px]">
      <p className="text-ink-soft text-sm">Memuat peta…</p>
    </div>
  ),
});
