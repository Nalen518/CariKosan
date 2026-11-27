import type { Metadata } from "next";
import { Reveal } from "@/components/motion";
import Link from "next/link";
import { Suspense } from "react";
import {
  CaretDown,
  CaretRight,
  Check,
  List,
  MapPin,
  MapTrifold,
  SlidersHorizontal,
  Star,
} from "@phosphor-icons/react/dist/ssr";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { rupiah } from "@/lib/pricing";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 11 Filter Search + 12 Map View (?view=peta). FR-FLT-01/02 (filters, AND), FR-FLT-03 (state in URL),
// FR-FLT-04 (map), FR-FLT-05 (sort), FR-FLT-06 (labelled, keyboard controls), UI-3. API LST-01, LST-03.
// Mockup: Figma results; the map stays blank (decided 18 Nov 2026).
// Campus is a single choice per LST-01 campusId (decided 19 Nov 2026; Figma showed checkboxes).
export const metadata: Metadata = { title: "Cari Kos" };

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
    facilities: "WiFi, dapur bersama",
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
];

const mapList = [
  {
    id: "kos-melati-sagan",
    name: "Kos Melati Sagan",
    place: "Sagan, 1,2 km dari FT UGM",
    price: 1450000,
    rating: "4,7",
  },
  {
    id: "kos-bu-ratmi",
    name: "Kos Bu Ratmi",
    place: "Pogung Baru, 1,4 km",
    price: 1300000,
    rating: "4,6",
  },
  {
    id: "kos-seruni-pogung",
    name: "Kos Seruni Pogung",
    place: "Pogung Lor, 1,0 km",
    price: 1350000,
    rating: "4,6",
  },
  {
    id: "wisma-asri-karangwuni",
    name: "Wisma Asri Karangwuni",
    place: "Karangwuni, 1,7 km",
    price: 1150000,
    rating: "4,4",
  },
  {
    id: "kos-teratai-sendowo",
    name: "Kos Teratai Sendowo",
    place: "Sendowo, 900 m",
    price: 1500000,
    rating: "4,4",
  },
];

const chipBase =
  "flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap";
const chipOff = "border-border-strong bg-background text-ink hover:bg-muted";
const chipOn = "border-primary bg-brand-subtle text-primary";
// radio chip: checked state styled from the hidden input
const radioChip = `${chipBase} ${chipOff} has-checked:border-primary has-checked:bg-brand-subtle has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-ring`;
const checkbox = "accent-primary size-5 shrink-0 cursor-pointer";

function RadioChip({
  name,
  value,
  label,
  checked,
}: {
  name: string;
  value: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className={`${radioChip} group`}>
      <input type="radio" name={name} value={value} defaultChecked={checked} className="sr-only" />
      <Check size={16} aria-hidden className="hidden group-has-checked:block" />
      {label}
    </label>
  );
}

function FilterCheckbox({
  name,
  value,
  label,
  count,
  checked,
  type = "checkbox",
}: {
  type?: "checkbox" | "radio";
  name: string;
  value: string;
  label: string;
  count?: number;
  checked?: boolean;
}) {
  return (
    <label className="text-ink flex cursor-pointer items-center gap-2.5 text-sm">
      <input type={type} name={name} value={value} defaultChecked={checked} className={checkbox} />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-muted-foreground text-xs">{count}</span>}
    </label>
  );
}

function FilterView() {
  return (
    <main className="mx-auto flex w-full max-w-[1440px] items-start gap-8 px-20 pt-6 pb-16">
      {/* FR-FLT-03: a GET form keeps the filters in the URL. shortcut: submits on Enter; live update comes with LST-01 */}
      <form
        action="/kos"
        aria-label="Filter"
        className="bg-background flex w-[320px] shrink-0 flex-col gap-6 rounded-lg border p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-ink text-xl leading-7 font-semibold">Filter</h2>
          <Link href="/kos" className={buttonVariants({ variant: "ghost" })}>
            Reset
          </Link>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Tipe kos</legend>
          <div className="flex gap-2">
            <RadioChip name="gender" value="putri" label="Putri" checked />
            <RadioChip name="gender" value="putra" label="Putra" />
            <RadioChip name="gender" value="campur" label="Campur" />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Harga all-in per bulan</legend>
          <div className="flex gap-2">
            {[
              ["priceMin", "Harga minimum", "800.000"],
              ["priceMax", "Harga maksimum", "1.500.000"],
            ].map(([name, label, value]) => (
              <label
                key={name}
                className="border-border-strong focus-within:border-ring text-ink flex h-10 flex-1 items-center rounded-md border px-3 text-sm"
              >
                <span aria-hidden>Rp</span>
                <span className="sr-only">{label}</span>
                <input
                  name={name}
                  inputMode="numeric"
                  defaultValue={value}
                  className="w-full min-w-0 outline-none"
                />
              </label>
            ))}
          </div>
          {/* shortcut: static slider visual from Figma; the two inputs above are the real control */}
          <div aria-hidden className="relative h-5">
            <span className="bg-muted absolute inset-x-0 top-2 h-1 rounded-[2px]" />
            <span className="bg-primary absolute top-2 left-10 h-1 w-[130px]" />
            <span className="border-primary bg-background absolute top-px left-8 size-[18px] rounded-full border-2" />
            <span className="border-primary bg-background absolute top-px left-[162px] size-[18px] rounded-full border-2" />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Dekat kampus</legend>
          <FilterCheckbox
            type="radio"
            name="campusId"
            value="ugm"
            label="UGM"
            count={412}
            checked
          />
          <FilterCheckbox type="radio" name="campusId" value="uny" label="UNY" count={186} />
          <FilterCheckbox type="radio" name="campusId" value="uii" label="UII" count={97} />
          <FilterCheckbox
            type="radio"
            name="campusId"
            value="uin-suka"
            label="UIN Sunan Kalijaga"
            count={134}
          />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Jarak maksimal</legend>
          <div className="flex gap-2">
            <RadioChip name="maxDistanceKm" value="1" label="1 km" />
            <RadioChip name="maxDistanceKm" value="2" label="2 km" checked />
            <RadioChip name="maxDistanceKm" value="3" label="3 km" />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Fasilitas</legend>
          <FilterCheckbox name="cookingAllowed" value="true" label="Boleh masak" checked />
          <FilterCheckbox name="facilities" value="kamar_mandi_dalam" label="Kamar mandi dalam" />
          <FilterCheckbox name="facilities" value="wifi" label="WiFi" checked />
          <FilterCheckbox name="facilities" value="parkir_motor" label="Parkir motor" />
          <FilterCheckbox name="facilities" value="ac" label="AC" />
          <FilterCheckbox name="facilities" value="laundry" label="Laundry" />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 text-sm font-semibold">Pemilik</legend>
          <FilterCheckbox
            name="verifiedOnly"
            value="true"
            label="Cuma yang terverifikasi"
            checked
          />
        </fieldset>
      </form>

      <section className="flex w-[928px] flex-col gap-5">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
              24 kos ditemukan
            </h1>
            <p className="text-ink-soft text-sm">Hasil langsung berubah saat filter diganti.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              <CaretDown aria-hidden />
              Paling dekat
            </button>
            <Link
              href="/kos"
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

        <div className="bg-background flex items-center gap-3 rounded-[12px] border py-3 pr-3 pl-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
          <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
          <p className="text-ink-soft flex-1 text-sm">
            Ribet pakai filter? Ceritain aja ke AI, misal &quot;yang tenang dan dekat masjid&quot;.
          </p>
          <Link href="/cari" className={buttonVariants({ variant: "outline" })}>
            Coba pakai AI
          </Link>
        </div>

        <Reveal className="grid grid-cols-3 gap-5">
          {results.map((l) => (
            <ListingCard key={l.id} {...l} />
          ))}
        </Reveal>

        <nav aria-label="Halaman" className="flex items-center gap-2">
          {[1, 2, 3, 4].map((n) =>
            n === 1 ? (
              <span key={n} aria-current="page" className={`${chipBase} ${chipOn}`}>
                <Check size={16} aria-hidden />1
              </span>
            ) : (
              <Link key={n} href={`/kos?page=${n}`} className={`${chipBase} ${chipOff}`}>
                {n}
              </Link>
            ),
          )}
          <Link href="/kos?page=2" className={buttonVariants({ variant: "ghost" })}>
            <CaretRight aria-hidden />
            Berikutnya
          </Link>
        </nav>
      </section>
    </main>
  );
}

const activeFilters = ["Kos putri", "Maks Rp1,5 juta", "Dekat UGM"];

function MapView() {
  return (
    <main className="flex flex-col">
      <div className="bg-background/70 flex items-center gap-2 border-b px-20 py-3">
        <Link href="/kos" className={buttonVariants({ variant: "outline" })}>
          <SlidersHorizontal aria-hidden />
          Semua filter
        </Link>
        {activeFilters.map((f) => (
          <span key={f} className={`${chipBase} ${chipOn}`}>
            <Check size={16} aria-hidden />
            {f}
          </span>
        ))}
        <span className={`${chipBase} ${chipOff}`}>Boleh masak</span>
        <span className={`${chipBase} ${chipOn}`}>
          <Check size={16} aria-hidden />
          Terverifikasi
        </span>
        <Link href="/kos" className={`${buttonVariants({ variant: "ghost" })} ml-auto`}>
          <List aria-hidden />
          Daftar
        </Link>
      </div>
      <div className="flex h-[calc(100vh-137px)] min-h-[600px]">
        <section className="flex w-[560px] shrink-0 flex-col gap-3 overflow-y-auto pt-5 pr-6 pl-20">
          <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
            18 kos di area peta
          </h1>
          <ul className="flex flex-col gap-3">
            {mapList.map((l, i) => (
              <li key={l.id}>
                <Link
                  href={`/kos/${l.id}`}
                  className={`flex items-center gap-3.5 rounded-[14px] border p-3 ${i === 0 ? "border-primary bg-cream" : "bg-background hover:bg-muted"}`}
                >
                  <span className="bg-placeholder h-[76px] w-24 shrink-0 rounded-md" />
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="text-ink font-semibold">{l.name}</span>
                    <span className="text-ink-soft text-xs">{l.place}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-ink text-sm font-semibold">{rupiah(l.price)}</span>
                      <span className="text-muted-foreground text-xs">/bulan, all-in</span>
                    </span>
                  </span>
                  <span className="text-ink flex items-center gap-1 text-sm font-semibold">
                    <Star size={14} weight="fill" className="text-rating" aria-hidden />
                    {l.rating}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {/* Map stays blank in the mockup phase (Leaflet + OSM later, LST-03) */}
        <div
          role="img"
          aria-label="Peta (belum tersedia)"
          className="bg-placeholder relative flex-1"
        >
          <p className="bg-background text-ink-soft absolute top-6 left-6 flex items-center gap-2 rounded-full px-3 py-2 text-xs">
            <MapPin size={16} aria-hidden />
            Pin menunjukkan area, alamat persis dibagikan setelah viewing
          </p>
        </div>
      </div>
    </main>
  );
}

async function View({ searchParams }: { searchParams: PageProps<"/kos">["searchParams"] }) {
  const { view } = await searchParams;
  return view === "peta" ? <MapView /> : <FilterView />;
}

export default function Page({ searchParams }: PageProps<"/kos">) {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      {/* Cache Components: request data (searchParams) must be read inside <Suspense> */}
      <Suspense fallback={null}>
        <View searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
