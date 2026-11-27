import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  CaretRight,
  Chat,
  Check,
  IdentificationCard,
  List,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from "@phosphor-icons/react/dist/ssr";
import { AiHeroBox } from "@/components/ai-ask-box";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 01 Home. FR-HOME-01 (AI hero), FR-HOME-02 (featured, LST-02), FR-HOME-03 (banner, REF-03).
// Mockup: content is the Figma copy; the API wiring comes later.
export const metadata: Metadata = { title: "Beranda" };

const suggestions = ["Kos putri dekat UGM", "Di bawah 1 juta", "Boleh bawa motor"];

const trust = [
  { icon: ShieldCheck, label: "Pemilik dicek KTP-nya" },
  { icon: Star, label: "Ulasan dari penghuni asli" },
  { icon: Check, label: "Harga udah all-in" },
];

const featured: ListingCardProps[] = [
  {
    id: "kos-melati-sagan",
    name: "Kos Melati Sagan",
    kind: "Kos Putri",
    location: "Sagan, 1,2 km dari FT UGM",
    facilities: "WiFi, dapur, kamar mandi dalam",
    rating: 4.7,
    reviewCount: 18,
    monthlyTotal: 1650000,
    includedNote: "Udah termasuk listrik, air, WiFi",
  },
  {
    id: "kos-pak-darmo-pogung",
    name: "Kos Pak Darmo Pogung",
    kind: "Kos Putra",
    location: "Pogung, 600 m dari FT UGM",
    facilities: "WiFi, parkir motor, laundry",
    rating: 4.5,
    reviewCount: 26,
    monthlyTotal: 1200000,
    includedNote: "Udah termasuk listrik, air, WiFi",
  },
  {
    id: "wisma-kinanti",
    name: "Wisma Kinanti",
    kind: "Kos Putri",
    location: "Karangmalang, 900 m dari UNY",
    facilities: "WiFi, AC, kamar mandi dalam",
    rating: 4.8,
    reviewCount: 11,
    monthlyTotal: 1450000,
    includedNote: "Udah termasuk listrik, air, WiFi",
  },
  {
    id: "griya-pandega",
    name: "Griya Pandega",
    kind: "Kos Campur",
    location: "Pandega Marta, 1,1 km dari FEB UGM",
    facilities: "WiFi, dapur bersama, parkir",
    rating: 4.3,
    reviewCount: 9,
    monthlyTotal: 950000,
    includedNote: "Udah termasuk listrik, air, WiFi",
  },
];

const reasons = [
  {
    icon: IdentificationCard,
    title: "Pemilik dicek KTP-nya",
    body: "Setiap pemilik upload KTP, dicek tim kami. Data KTP dihapus setelah selesai.",
  },
  {
    icon: Chat,
    title: "Ulasan dari penghuni asli",
    body: "Cuma yang pernah ngekos di sana yang bisa kasih ulasan. Nggak ada ulasan titipan.",
  },
  {
    icon: List,
    title: "Harga udah all-in",
    body: "Sewa, listrik, air, WiFi, sampai kebersihan ditulis jelas. Nggak ada kaget di akhir bulan.",
  },
];

export default function Page() {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader />
      <main>
        <section className="bg-cream relative h-[720px] overflow-hidden">
          <Image
            src="/images/hero-jogja-street.png"
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
          <div className="from-cream/92 via-cream/75 to-cream/0 absolute inset-0 bg-linear-to-r via-42% to-62%" />
          <div className="absolute top-[102px] left-[120px] flex w-[600px] flex-col items-start gap-5">
            <h1 className="text-ink font-serif text-[68px] leading-[72px] tracking-[-1px]">
              Cari kos di Jogja,
              <br />
              tanpa drama.
            </h1>
            <p className="text-ink-soft">
              Ceritain maunya kamu pakai bahasa sehari-hari. AI kami carikan dari kos yang
              pemiliknya sudah dicek KTP-nya, lengkap dengan harga all-in.
            </p>
            <AiHeroBox placeholder="Misal: kos putri dekat FT UGM, maks 1,5 juta, bisa masak" />
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-sm">Coba:</span>
              {suggestions.map((s) => (
                <Link
                  key={s}
                  href={`/cari?q=${encodeURIComponent(s)}`}
                  className="border-border-strong bg-background text-ink hover:bg-muted flex h-9 items-center rounded-full border px-4 text-sm font-medium"
                >
                  {s}
                </Link>
              ))}
            </div>
            <Link href="/kos" className={buttonVariants({ variant: "ghost" })}>
              <SlidersHorizontal aria-hidden />
              Lebih suka pakai filter
            </Link>
          </div>
          <ul className="bg-background/96 absolute bottom-8 left-[120px] flex gap-8 rounded-lg border px-6 py-4 shadow-md">
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="text-ink flex items-center gap-2 text-sm font-medium">
                <Icon size={20} weight={Icon === Star ? "fill" : "regular"} aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </section>

        <section className="px-20 pt-8">
          <div className="border-sogan bg-sogan-subtle flex items-center gap-3 rounded-lg border px-6 py-3">
            <Calendar size={20} className="text-sogan" aria-hidden />
            <p className="text-ink flex-1 text-sm font-semibold">
              Juli sampai Agustus itu musim cari kos. Kamar dekat kampus cepat habis, jadwalin
              viewing dari sekarang.
            </p>
            <Link href="/kos" className={buttonVariants({ variant: "ghost" })}>
              Lihat yang masih kosong
            </Link>
          </div>
        </section>

        <section className="flex flex-col gap-6 px-20 pt-12 pb-[72px]">
          <div className="flex items-end justify-between">
            <div className="flex flex-col gap-1">
              <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
                Kos terverifikasi pilihan
              </h2>
              <p className="text-ink-soft text-sm">
                Dekat UGM, UNY, dan UII. Semua pemiliknya sudah lolos cek KTP.
              </p>
            </div>
            <Link href="/kos?verifiedOnly=true" className={buttonVariants({ variant: "ghost" })}>
              <CaretRight aria-hidden />
              Lihat semua
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-8">
            {featured.map((l) => (
              <ListingCard key={l.id} {...l} />
            ))}
          </div>
        </section>

        <section className="bg-cream flex flex-col gap-8 px-20 pt-16 pb-[72px]">
          <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
            Kenapa cari kos di sini
          </h2>
          <div className="flex gap-8">
            {reasons.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-1 flex-col gap-3">
                <span className="bg-background grid size-12 place-items-center rounded-[12px] border">
                  <Icon size={24} className="text-primary" aria-hidden />
                </span>
                <h3 className="text-ink text-xl leading-7 font-semibold">{title}</h3>
                <p className="text-ink-soft text-sm">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
