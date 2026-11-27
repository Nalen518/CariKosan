import type { Metadata } from "next";
import Link from "next/link";
import {
  Bed,
  Calendar,
  CaretRight,
  Chat,
  Check,
  Columns,
  CookingPot,
  Flag,
  Heart,
  LockKey,
  MapPin,
  Motorcycle,
  ShieldCheck,
  Shower,
  Snowflake,
  Star,
  User,
  WashingMachine,
  WifiHigh,
} from "@phosphor-icons/react/dist/ssr";
import { feeLabel, monthlyTotal, rupiah, type Fee } from "@/lib/pricing";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 03 Listing Detail. FR-LST-01 (badge, cost breakdown, ≥3 photos, facilities, rules),
// FR-LST-05 (location), FR-REV-03 (Verified Stay badge), UI-4 (tabs + actions). API LST-04, REV-01.
// Mockup: shows the Figma listing for every id; LST-04 wiring comes later.
export const metadata: Metadata = { title: "Detail Kos" };

const id = "kos-melati-sagan";

const facilities = [
  { icon: Bed, label: "Kasur dan lemari" },
  { icon: CookingPot, label: "Boleh masak" },
  { icon: Shower, label: "Kamar mandi dalam" },
  { icon: WifiHigh, label: "WiFi 50 Mbps" },
  { icon: Motorcycle, label: "Parkir motor" },
  { icon: LockKey, label: "Jam malam 22.00" },
  { icon: WashingMachine, label: "Laundry kiloan" },
  { icon: Snowflake, label: "Kipas angin" },
];

const reviews = [
  {
    name: "Nadia",
    stay: "Ngekos Agu 2024 s.d. Jun 2026",
    rating: 5,
    text: "Ibu Sri ramah, kamar bersih, dapur bersama selalu rapi. Jalan ke FT cuma 15 menit.",
  },
  {
    name: "Salsa",
    stay: "Ngekos Jan s.d. Des 2025",
    rating: 4,
    text: "Tenang buat belajar. Minusnya parkiran motor agak sempit kalau malam.",
  },
];

const rent = 1150000;
const fees: [string, Fee][] = [
  ["Listrik", { mode: "estimate", amount: 150000 }],
  ["Air", { mode: "fixed", amount: 50000 }],
  ["WiFi", { mode: "fixed", amount: 50000 }],
  ["Kebersihan", { mode: "fixed", amount: 50000 }],
];

const card = "bg-background rounded-lg border p-6";

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" role="tenant" />
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-20 pt-6 pb-16">
        <Link href="/cari" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
          Kembali ke hasil AI
        </Link>

        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-2.5">
            <div className="flex gap-2">
              <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                Terverifikasi
              </span>
              <span className="bg-muted text-ink-soft flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                <User size={14} aria-hidden />
                Kos Putri
              </span>
            </div>
            <h1 className="page-title">Kos Melati Sagan</h1>
            <div className="flex items-center gap-4 text-sm">
              <p className="text-ink-soft flex items-center gap-1.5">
                <MapPin size={18} aria-hidden />
                Jl. Sagan Kidul, 1,2 km dari FT UGM
              </p>
              <p className="flex items-center gap-1.5">
                <Star size={18} weight="fill" className="text-rating" aria-hidden />
                <span className="text-ink font-semibold">4,7</span>
                <span className="text-ink-soft">dari 18 penghuni</span>
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              <Heart aria-hidden />
              Simpan
            </button>
            <Link href={`/bandingkan?ids=${id}`} className={buttonVariants({ variant: "outline" })}>
              <Columns aria-hidden />
              Bandingkan
            </Link>
          </div>
        </div>

        {/* shortcut: grey photo placeholders (Figma bg/placeholder) until LST-04 photos exist */}
        <div className="grid h-[420px] grid-cols-[760px_1fr_1fr] grid-rows-2 gap-3">
          <div className="bg-placeholder relative row-span-2 rounded-lg">
            <span className="text-ink-soft absolute bottom-3 left-4 text-xs">
              Kamar tampak depan
            </span>
          </div>
          <div className="bg-placeholder rounded-lg" />
          <div className="bg-placeholder rounded-lg" />
          <div className="bg-placeholder rounded-lg" />
          <div className="bg-placeholder relative rounded-lg">
            <button
              type="button"
              className="bg-background text-ink absolute right-3 bottom-3 rounded-md px-3 py-1.5 text-xs font-medium"
            >
              Lihat 12 foto
            </button>
          </div>
        </div>

        <div className="flex items-start gap-8">
          <div className="flex w-[848px] flex-col gap-6">
            <nav className="flex gap-6 border-b text-sm" aria-label="Bagian listing">
              <Link
                href="#ringkasan"
                aria-current="true"
                className="border-primary text-primary -mb-px border-b-2 pb-3 font-semibold"
              >
                Ringkasan
              </Link>
              <Link href="#ulasan" className="text-ink-soft hover:text-ink pb-3 font-medium">
                Ulasan (18)
              </Link>
            </nav>

            <section id="ringkasan" className={`${card} flex flex-col gap-4`}>
              <h2 className="text-ink text-xl leading-7 font-semibold">Fasilitas</h2>
              <ul className="grid grid-cols-4 gap-x-4 gap-y-4">
                {facilities.map(({ icon: Icon, label }) => (
                  <li key={label} className="text-ink flex items-center gap-3 text-sm">
                    <Icon size={24} className="text-icon" aria-hidden />
                    {label}
                  </li>
                ))}
              </ul>
            </section>

            <section className={`${card} flex items-center justify-between`}>
              <div className="flex items-center gap-3.5">
                <span className="bg-brand-subtle text-primary grid size-[52px] place-items-center rounded-full font-semibold">
                  IS
                </span>
                <div className="flex flex-col gap-1">
                  <p className="flex items-center gap-2">
                    <span className="text-ink font-semibold">Ibu Sri</span>
                    <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                      <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                      KTP terverifikasi
                    </span>
                  </p>
                  <p className="text-ink-soft text-sm">
                    Pemilik sejak 2018, 6 kamar. Biasanya balas dalam 2 jam.
                  </p>
                </div>
              </div>
              <Link href={`/kos/${id}/tanya`} className={buttonVariants({ variant: "outline" })}>
                <Chat aria-hidden />
                Tanya pemilik
              </Link>
            </section>

            <section id="ulasan" className={`${card} flex flex-col gap-4`}>
              <div className="flex items-center justify-between">
                <h2 className="text-ink text-xl leading-7 font-semibold">Kata penghuni</h2>
                <Link href="#ulasan" className={buttonVariants({ variant: "ghost" })}>
                  <CaretRight aria-hidden />
                  Lihat 18 ulasan
                </Link>
              </div>
              {reviews.map((r) => (
                <article key={r.name} className="flex flex-col gap-2 border-t pt-4">
                  <p className="flex items-center gap-2.5">
                    <span className="text-ink text-sm font-semibold">{r.name}</span>
                    <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                      <Check size={14} className="text-success-icon" aria-hidden />
                      {r.stay}
                    </span>
                  </p>
                  <p className="flex gap-0.5" aria-label={`Rating ${r.rating} dari 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={14}
                        weight="fill"
                        className={n <= r.rating ? "text-rating" : "text-border-strong"}
                        aria-hidden
                      />
                    ))}
                  </p>
                  <p className="text-ink-soft text-sm">{r.text}</p>
                </article>
              ))}
            </section>

            <section className={`${card} flex flex-col gap-4`}>
              <h2 className="text-ink text-xl leading-7 font-semibold">Lokasi</h2>
              {/* Map stays a blank placeholder in the mockup phase */}
              <div className="bg-placeholder relative grid h-[220px] place-items-center rounded-[12px]">
                <span className="bg-primary rounded-full px-3 py-1 text-xs font-medium text-white shadow-[0_8px_12px_rgb(15_23_42/0.08)]">
                  Rp1,45 jt
                </span>
              </div>
              <p className="text-muted-foreground text-xs">
                Alamat lengkap dibagikan setelah viewing dikonfirmasi.
              </p>
            </section>
          </div>

          <aside className="flex w-[400px] flex-col items-start gap-4">
            <section className={`${card} flex w-full flex-col gap-3 text-sm`}>
              <h2 className="text-ink text-base font-semibold">Biaya per bulan</h2>
              <p className="flex justify-between">
                <span className="text-ink-soft">Sewa kamar</span>
                <span className="text-ink">{rupiah(rent)}</span>
              </p>
              {fees.map(([label, fee]) => (
                <p key={label} className="flex justify-between">
                  <span className="text-ink-soft">{label}</span>
                  <span className="text-ink">{feeLabel(fee)}</span>
                </p>
              ))}
              <p className="flex justify-between border-t pt-3 leading-6">
                <span className="text-ink text-base font-semibold">Total per bulan</span>
                <span className="text-primary text-lg font-bold">
                  {rupiah(
                    monthlyTotal(
                      rent,
                      fees.map(([, f]) => f),
                    ),
                  )}
                </span>
              </p>
              <p className="text-muted-foreground flex justify-between text-xs">
                <span>Deposit (sekali, balik lagi)</span>
                <span>{rupiah(1000000)}</span>
              </p>
              <p className="text-success flex items-center gap-1 text-xs font-medium">
                <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                Nggak ada biaya tersembunyi
              </p>
            </section>

            <section className={`${card} flex w-full flex-col gap-3`}>
              <Link href={`/kos/${id}/viewing`} className={buttonVariants({ size: "lg" })}>
                <Calendar aria-hidden />
                Ajukan viewing
              </Link>
              <Link
                href={`/kos/${id}/tanya`}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                <Chat aria-hidden />
                Tanya pemilik
              </Link>
              <p className="text-muted-foreground text-xs">
                Nomor HP kamu nggak dibagikan ke pemilik.
              </p>
            </section>

            <Link href={`/kos/${id}/lapor`} className={buttonVariants({ variant: "ghost" })}>
              <Flag aria-hidden />
              Laporkan listing ini
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
