import type { Metadata } from "next";
import Link from "next/link";
import { Columns } from "@phosphor-icons/react/dist/ssr";
import { AccountTabs } from "@/components/account-tabs";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 16 Saved Listings. FR-FAV-01 (saved, unsave), FR-FAV-02 (pick 2–3 to compare). API FAV-01/03, FAV-04.
// Per SRD (decided 19 Nov 2026) no "Harga turun" / "Sisa 1 kamar" badges under the cards.
// Mockup: Figma selection (2 of 4 picked); the compare link carries those ids.
export const metadata: Metadata = { title: "Kos Tersimpan" };

const note = "Udah termasuk listrik, air, WiFi";
const saved: (ListingCardProps & { picked: boolean })[] = [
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
    picked: true,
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
    picked: true,
  },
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
    picked: false,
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
    picked: false,
  },
];

const picked = saved.filter((s) => s.picked);

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader role="tenant" reminder="Viewing Selasa 10.00" />
      <main className="flex flex-col gap-6 px-20 pt-8 pb-[72px]">
        <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">Akun saya</h1>
        <AccountTabs active="/akun/tersimpan" />

        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-ink text-xl leading-7 font-semibold">4 kos tersimpan</h2>
            <p className="text-ink-soft text-sm">Pilih 2 sampai 3 kos untuk dibandingkan.</p>
          </div>
          <Link
            href={`/bandingkan?ids=${picked.map((s) => s.id).join(",")}`}
            className={buttonVariants()}
          >
            <Columns aria-hidden />
            Bandingkan {picked.length} kos
          </Link>
        </div>

        <ul className="grid grid-cols-4 gap-8">
          {saved.map(({ picked: isPicked, ...card }) => (
            <li key={card.id} className="flex flex-col gap-2.5">
              <ListingCard {...card} saved />
              <label className="text-ink-soft flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  name="compare"
                  value={card.id}
                  defaultChecked={isPicked}
                  className="accent-primary size-5"
                />
                Pilih untuk bandingkan
                <span className="sr-only"> {card.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
