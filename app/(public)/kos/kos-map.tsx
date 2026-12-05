"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MapPin, Star } from "@phosphor-icons/react";
import { apiGet } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import type { Gender, ListingCard } from "@/lib/contracts/listings";
import { placeLine } from "@/lib/listing-labels";
import { rupiah } from "@/lib/pricing";

// Figma 12 Map View. FR-FLT-04, API LST-03 (pins in the visible area, max 300) + LST-01 for the list.

type Pin = {
  id: string;
  lat: number;
  lng: number;
  monthlyTotal: number;
  gender: Gender;
  ownerVerified: boolean;
};

/** Balairung UGM: the launch area is around UGM (OI-5). */
const START: [number, number] = [-7.77, 110.3776];

const shortPrice = (n: number) =>
  `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt`;

function pinIcon(price: number, active: boolean) {
  return L.divIcon({
    className: "",
    iconSize: undefined,
    html: `<span class="${active ? "bg-primary text-primary-foreground" : "bg-background text-ink"} block -translate-x-1/2 -translate-y-full rounded-full border px-2 py-1 text-xs font-semibold whitespace-nowrap shadow-sm">${shortPrice(price)}</span>`,
  });
}

/** Reports the visible box as LST-03 `bbox=minLng,minLat,maxLng,maxLat` after every move. */
function BoundsWatcher({ onChange }: { onChange: (bbox: string) => void }) {
  const map = useMapEvents({ moveend: () => report() });
  function report() {
    const b = map.getBounds();
    onChange(
      [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((n) => n.toFixed(5)).join(","),
    );
  }
  useEffect(report, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on mount
  return null;
}

export default function KosMap({
  query,
  campusShort,
}: {
  query: Record<string, string>;
  campusShort?: string;
}) {
  const [bbox, setBbox] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const pins = useQuery({
    queryKey: ["listings-map", query, bbox],
    queryFn: () => apiGet<{ data: Pin[] }>("/listings/map", { ...query, bbox: bbox! }),
    enabled: bbox !== null,
    placeholderData: keepPreviousData,
  });
  const cards = useQuery({
    queryKey: ["listings", query, "map-list"],
    queryFn: () => apiGet<Paginated<ListingCard>>("/listings", { ...query, pageSize: "50" }),
  });

  const visible = useMemo(() => {
    const ids = new Set(pins.data?.data.map((p) => p.id));
    return (cards.data?.data ?? []).filter((c) => ids.has(c.id));
  }, [pins.data, cards.data]);
  const count = pins.data?.data.length;

  return (
    <div className="flex flex-col lg:h-[calc(100vh-137px)] lg:min-h-[600px] lg:flex-row">
      <section className="flex w-full shrink-0 flex-col gap-3 px-4 pt-5 pb-6 lg:w-[560px] lg:overflow-y-auto lg:pr-6 lg:pl-20">
        <h1
          className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]"
          aria-live="polite"
        >
          {count === undefined ? "Memuat peta…" : `${count} kos di area peta`}
        </h1>
        {(pins.isError || cards.isError) && (
          <p className="text-sogan text-sm">Gagal memuat kos. Coba geser peta atau muat ulang.</p>
        )}
        {count === 0 && (
          <p className="text-ink-soft text-sm">
            Belum ada kos yang cocok di area ini. Coba geser peta atau longgarkan filter.
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {visible.map((l) => (
            <li key={l.id}>
              <Link
                href={`/kos/${l.id}`}
                onMouseEnter={() => setSelected(l.id)}
                className={`flex items-center gap-3.5 rounded-[14px] border p-3 ${selected === l.id ? "border-primary bg-cream" : "bg-background hover:bg-muted"}`}
              >
                <span className="bg-placeholder relative h-[76px] w-24 shrink-0 overflow-hidden rounded-md">
                  {l.coverPhotoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                    <img src={l.coverPhotoUrl} alt="" className="size-full object-cover" />
                  )}
                </span>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-ink font-semibold">{l.kosName}</span>
                  <span className="text-ink-soft text-xs">{placeLine(l, campusShort)}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-ink text-sm font-semibold">
                      {rupiah(l.price.monthlyTotal)}
                    </span>
                    <span className="text-muted-foreground text-xs">/bulan, all-in</span>
                  </span>
                </span>
                {l.rating.average != null && (
                  <span className="text-ink flex items-center gap-1 text-sm font-semibold">
                    <Star size={14} weight="fill" className="text-rating" aria-hidden />
                    {l.rating.average.toLocaleString("id-ID", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <div className="relative h-[55vh] max-lg:order-first lg:h-auto lg:flex-1">
        <MapContainer
          center={START}
          zoom={15}
          scrollWheelZoom
          className="size-full"
          aria-label="Peta kos"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <BoundsWatcher onChange={setBbox} />
          {pins.data?.data.map((p) => (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={pinIcon(p.monthlyTotal, selected === p.id)}
              title={rupiah(p.monthlyTotal)}
              eventHandlers={{
                click: () => {
                  setSelected(p.id);
                  document
                    .querySelector(`a[href="/kos/${p.id}"]`)
                    ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                },
              }}
            />
          ))}
        </MapContainer>
        <p className="bg-background text-ink-soft pointer-events-none absolute top-6 left-16 z-[1000] flex items-center gap-2 rounded-full px-3 py-2 text-xs shadow-sm">
          <MapPin size={16} aria-hidden />
          Pin menunjukkan area, alamat persis dibagikan setelah viewing
        </p>
      </div>
    </div>
  );
}
