import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  Columns,
  Info,
  List,
  MapTrifold,
  SlidersHorizontal,
} from "@phosphor-icons/react/dist/ssr";
import { AiAskBox } from "@/components/ai-ask-box";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 02 AI Results. FR-AI-S-02 (ranked results), FR-AI-S-03 (relaxed "Hampir cocok"),
// FR-AI-C-01 (clarifying chips), FR-AI-S-07 (open as filters), AI-01 response shape.
// Mockup: the conversation and results are the Figma content; AI-01 wiring comes later.
export const metadata: Metadata = { title: "Hasil Pencarian AI" };

const note = "Udah termasuk listrik, air, WiFi";

const results: ListingCardProps[] = [
  {
    id: "kos-melati-sagan",
    name: "Kos Melati Sagan",
    kind: "Kos Putri",
    location: "Sagan, 1,2 km dari FT UGM",
    facilities: "WiFi, dapur, kamar mandi dalam",
    rating: 4.7,
    reviewCount: 18,
    monthlyTotal: 1450000,
    includedNote: note,
  },
  {
    id: "kos-bu-ratmi",
    name: "Kos Bu Ratmi",
    kind: "Kos Putri",
    location: "Pogung Baru, 1,4 km dari FT UGM",
    facilities: "WiFi, dapur bersama, jam malam 22.00",
    rating: 4.6,
    reviewCount: 14,
    monthlyTotal: 1300000,
    includedNote: note,
  },
  {
    id: "wisma-asri-karangwuni",
    name: "Wisma Asri Karangwuni",
    kind: "Kos Putri",
    location: "Karangwuni, 1,7 km dari FT UGM",
    facilities: "WiFi, dapur, parkir motor",
    rating: 4.4,
    reviewCount: 21,
    monthlyTotal: 1150000,
    includedNote: note,
  },
  {
    id: "kos-dahlia-blimbingsari",
    name: "Kos Dahlia Blimbingsari",
    kind: "Kos Putri",
    location: "Blimbingsari, 1,9 km dari FT UGM",
    facilities: "WiFi, dapur, laundry",
    rating: 4.5,
    reviewCount: 8,
    monthlyTotal: 1400000,
    includedNote: note,
  },
];

const almost: ListingCardProps[] = [
  {
    id: "kos-kenanga-sendowo",
    name: "Kos Kenanga Sendowo",
    kind: "Kos Putri",
    location: "Sendowo, 800 m dari FT UGM",
    facilities: "WiFi, dapur, AC",
    rating: 4.8,
    reviewCount: 12,
    monthlyTotal: 1600000,
    includedNote: note,
  },
  {
    id: "kos-anggrek-sagan",
    name: "Kos Anggrek Sagan",
    kind: "Kos Putri",
    location: "Sagan, 1,3 km dari FT UGM",
    facilities: "WiFi, dapur, kamar mandi dalam",
    rating: 4.2,
    reviewCount: 5,
    monthlyTotal: 1550000,
    includedNote: note,
    verified: false,
  },
];

const understood = ["Kos putri", "Maks Rp1,5 juta", "Dekat FT UGM", "Boleh masak"];
// FR-AI-S-07: the parsed filters open in Filter Search (LST-01 params)
const asFilters = "/kos?gender=putri&priceMax=1500000&campusId=ugm-ft&cookingAllowed=true";

const chip =
  "flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap";

function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className="bg-ink w-[280px] self-end rounded-lg rounded-br-[4px] px-3 py-2 text-sm text-white">
      {children}
    </p>
  );
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="bg-brand-subtle grid size-7 shrink-0 place-items-center rounded-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
        <img src="/images/icon-chat-ai.svg" alt="" width={16} height={16} />
      </span>
      <div className="bg-muted text-ink flex flex-1 flex-col gap-2 rounded-lg rounded-tl-[4px] px-3 py-2 text-sm">
        {children}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      <main className="mx-auto flex w-full max-w-[1440px] items-start gap-8 px-20 pt-6 pb-12">
        <aside
          aria-label="Cari pakai AI"
          className="bg-background sticky top-6 flex w-[400px] shrink-0 flex-col gap-4 rounded-lg border p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-ink font-semibold">Cari pakai AI</h2>
            <Link href="/cari" className={buttonVariants({ variant: "ghost" })}>
              Mulai ulang
            </Link>
          </div>
          <UserBubble>kos putri dekat FT UGM, budget 1,5 juta, bisa masak</UserBubble>
          <AiBubble>
            <p>
              Ketemu 4 kos putri terverifikasi dekat FT UGM, maks Rp1,5 juta, dan boleh masak.
              Paling dekat Kos Melati Sagan, 1,2 km.
            </p>
            {/* FR-AI-S-04 grounding source line */}
            <p className="text-muted-foreground text-xs">Dari 4 listing terverifikasi</p>
          </AiBubble>
          <UserBubble>yang tenang ya</UserBubble>
          <AiBubble>
            <p>Tenang yang kayak gimana nih? Budget, area, dan kos putri tetap aku pakai.</p>
            <div className="flex flex-wrap gap-2">
              {["Jauh dari jalan raya", "Ada jam malam"].map((o) => (
                <Link
                  key={o}
                  href={`/cari?q=${encodeURIComponent(o)}`}
                  className={`${chip} border-border-strong bg-background text-ink hover:bg-muted`}
                >
                  {o}
                </Link>
              ))}
            </div>
          </AiBubble>
          <AiAskBox
            action="/cari"
            label="Tambah permintaan"
            placeholder="Misal: ada parkir motor"
          />
          <div className="flex gap-3 rounded-md border px-4 py-3 text-sm">
            <Info size={20} className="text-icon shrink-0" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <p className="text-ink font-semibold">Hasil cuma dari listing CariKosan</p>
              <p className="text-ink-soft">
                AI CariKosan nggak bakal ngarang listing. Permintaanmu dicatat untuk keamanan.
              </p>
            </div>
          </div>
        </aside>

        <section className="flex w-[848px] flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
                4 kos cocok
              </h1>
              <p className="text-ink-soft text-sm">Diurutkan dari yang paling dekat ke FT UGM</p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/cari"
                aria-current="page"
                className={buttonVariants({ variant: "outline" })}
              >
                <List aria-hidden />
                Daftar
              </Link>
              <Link href="/kos?view=peta" className={buttonVariants({ variant: "ghost" })}>
                <MapTrifold aria-hidden />
                Peta
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">Dipahami AI:</span>
            <ul className="flex gap-2">
              {understood.map((f) => (
                <li key={f} className={`${chip} border-primary bg-brand-subtle text-primary`}>
                  <Check size={16} aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <Link href={asFilters} className={buttonVariants({ variant: "ghost" })}>
              <SlidersHorizontal aria-hidden />
              Ubah filter
            </Link>
          </div>

          <div className="grid w-[824px] grid-cols-2 gap-6">
            {results.map((l) => (
              <ListingCard key={l.id} {...l} />
            ))}
          </div>

          {/* FR-AI-S-03: closest matches with the relaxed criterion explained */}
          <div className="flex flex-col gap-4 pt-2">
            <h2 className="text-ink text-xl leading-7 font-semibold">Hampir cocok</h2>
            <p className="text-ink-soft text-sm">
              Budget kamu aku longgarkan sedikit, sampai Rp1,6 juta. Kriteria lain tetap sama.
            </p>
            <div className="grid w-[824px] grid-cols-2 gap-6">
              {almost.map((l) => (
                <ListingCard key={l.id} {...l} />
              ))}
            </div>
          </div>

          <div className="bg-ink flex items-center justify-between rounded-[14px] py-3.5 pr-3.5 pl-5">
            <p className="text-sm font-semibold text-white">
              2 kos dipilih: Kos Melati Sagan, Kos Bu Ratmi
            </p>
            <Link href="/bandingkan?ids=kos-melati-sagan,kos-bu-ratmi" className={buttonVariants()}>
              <Columns aria-hidden />
              Bandingkan
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
