import type { Metadata } from "next";
import { Reveal } from "@/components/motion";
import Link from "next/link";
import { Calendar, CaretRight, Chat, Columns, Info } from "@phosphor-icons/react/dist/ssr";
import { AiHeroBox } from "@/components/ai-ask-box";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { rupiah } from "@/lib/pricing";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 10 Home (Keisha): logged-in tenant Home. FR-HOME-01 (AI hero), FR-VIEW-02 (my viewing),
// FR-FAV-01 (saved). shortcut: own route until auth exists; it becomes the logged-in branch of "/".
// Follows the SRD over Figma (decided 19 Nov 2026): no saved searches, filter-based recommendations or
// price/room alerts; the bottom section is the FR-HOME-02 featured verified listings (LST-02).
export const metadata: Metadata = { title: "Beranda" };

const saved = [
  {
    id: "kos-bu-ratmi",
    name: "Kos Bu Ratmi",
    price: 1300000,
  },
  {
    id: "kos-kenanga-sendowo",
    name: "Kos Kenanga Sendowo",
    price: 1600000,
  },
  { id: "wisma-asri-karangwuni", name: "Wisma Asri Karangwuni", price: 1150000 },
];

const note = "Udah termasuk listrik, air, WiFi";
const featured: ListingCardProps[] = [
  {
    id: "kos-seruni-pogung",
    name: "Kos Seruni Pogung",
    kind: "Kos Putri",
    location: "Pogung Lor, 1,0 km dari FT UGM",
    facilities: "WiFi, dapur, parkir motor",
    rating: 4.6,
    reviewCount: 7,
    monthlyTotal: 1350000,
    includedNote: note,
  },
  {
    id: "kos-bu-ratmi",
    name: "Kos Bu Ratmi",
    kind: "Kos Putri",
    location: "Pogung Baru, 1,4 km dari FT UGM",
    facilities: "WiFi, dapur bersama",
    rating: 4.6,
    reviewCount: 14,
    monthlyTotal: 1300000,
    includedNote: note,
  },
  {
    id: "kos-teratai-sendowo",
    name: "Kos Teratai Sendowo",
    kind: "Kos Putri",
    location: "Sendowo, 900 m dari FT UGM",
    facilities: "WiFi, dapur, KM dalam",
    rating: 4.4,
    reviewCount: 6,
    monthlyTotal: 1500000,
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
];

const panel = "bg-background flex flex-1 flex-col gap-4 rounded-lg border p-6";
const panelTitle = "text-ink text-xl leading-7 font-semibold";

export default function Page() {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader active="/kos" role="tenant" reminder="Viewing Selasa 10.00" />
      <main>
        <section className="bg-cream flex flex-col gap-5 px-20 pt-10 pb-10">
          <h1 className="page-title">Halo Keisha, lanjut cari kos?</h1>
          <AiHeroBox
            placeholder="Misal: yang dekat FT UGM tapi ada parkir motor"
            className="w-[860px]"
          />
        </section>

        <div className="flex items-start gap-6 px-20 pt-10">
          <section className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={panelTitle}>Viewing kamu</h2>
              <Link href="/akun/viewing" className={buttonVariants({ variant: "ghost" })}>
                <CaretRight aria-hidden />
                Lihat semua
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <span className="bg-placeholder h-[72px] w-[88px] rounded-md" />
              <div className="flex flex-col gap-1">
                <p className="text-ink font-semibold">Kos Melati Sagan</p>
                <p className="text-ink-soft text-sm">Selasa, 4 Nov 2026, 10.00</p>
                <StatusBadge tone="pending" icon={Info}>
                  Menunggu konfirmasi pemilik
                </StatusBadge>
              </div>
            </div>
            <div className="flex gap-2">
              <Link href="/akun/viewing" className={buttonVariants({ variant: "outline" })}>
                <Calendar aria-hidden />
                Atur ulang jadwal
              </Link>
              <Link
                href="/kos/kos-melati-sagan/tanya"
                className={buttonVariants({ variant: "ghost" })}
              >
                <Chat aria-hidden />
                Chat pemilik
              </Link>
            </div>
          </section>

          <section className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={panelTitle}>Tersimpan (3)</h2>
              <Link
                href={`/bandingkan?ids=${saved.map((s) => s.id).join(",")}`}
                className={buttonVariants({ variant: "ghost" })}
              >
                <Columns aria-hidden />
                Bandingkan
              </Link>
            </div>
            <ul className="flex flex-col gap-4">
              {saved.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <span className="bg-placeholder h-11 w-14 rounded-[8px]" />
                  <div className="flex flex-1 flex-col gap-0.5">
                    <Link href={`/kos/${s.id}`} className="text-ink text-sm font-semibold">
                      {s.name}
                    </Link>
                    <span className="text-ink-soft text-xs">{rupiah(s.price)} /bulan</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="flex flex-col gap-5 px-20 pt-12 pb-[72px]">
          <div className="flex flex-col gap-1">
            <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
              Kos terverifikasi pilihan
            </h2>
            <p className="text-ink-soft text-sm">
              Dekat UGM, UNY, dan UII. Semua pemiliknya sudah lolos cek KTP.
            </p>
          </div>
          <Reveal className="grid grid-cols-4 gap-8">
            {featured.map((l) => (
              <ListingCard key={l.id} {...l} />
            ))}
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
