import type { Metadata } from "next";
import { Reveal } from "@/components/motion";
import Link from "next/link";
import { Suspense } from "react";
import {
  CaretLeft,
  CaretRight,
  Check,
  List,
  MapTrifold,
  SlidersHorizontal,
} from "@phosphor-icons/react/dist/ssr";
import { ListingCard, toCardProps } from "@/components/listing-card";
import { SiteHeader } from "@/components/site-header";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  listingSearchQuerySchema,
  type Facility,
  type ListingCard as ApiListingCard,
} from "@/lib/contracts/listings";
import type { Paginated } from "@/lib/contracts/common";
import { FACILITY_LABELS, GENDER_LABELS, formatKm } from "@/lib/listing-labels";
import { rupiah } from "@/lib/pricing";
import { toListingQuery, toQueryString } from "@/lib/search-params";
import { sessionDb } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/http";
import { searchListings } from "@/lib/server/services/listings";
import { listCampuses, type Campus } from "@/lib/server/services/reference";
import { FilterForm, ResetButton, SortSelect } from "./filter-form";
import { KosMapLoader } from "./kos-map-loader";
import { PageLoader } from "@/components/page-loader";

// Figma 11 Filter Search + 12 Map View (?view=peta). FR-FLT-01/02 (filters, AND), FR-FLT-03 (state in URL),
// FR-FLT-04 (map), FR-FLT-05 (sort), FR-FLT-06 (labelled, keyboard controls), UI-3. API LST-01, LST-03, REF-01.
// Campus is a single choice per LST-01 campusId (decided 19 Nov 2026); options are the UGM faculties
// from REF-01 (decided 1 Dec 2026, no per-campus counts in the API).
export const metadata: Metadata = { title: "Cari Kos" };

const PAGE_SIZE = 12;

/** Figma filter set (Fasilitas group). */
const FILTER_FACILITIES: Facility[] = [
  "kamar_mandi_dalam",
  "wifi",
  "parkir_motor",
  "ac",
  "laundry",
];

const SORTS = [
  { value: "", label: "Paling relevan" },
  { value: "distance", label: "Paling dekat" },
  { value: "monthlyTotal", label: "Termurah" },
  { value: "-monthlyTotal", label: "Termahal" },
  { value: "-rating", label: "Rating tertinggi" },
  { value: "-updatedAt", label: "Terbaru" },
];

const chipBase =
  "flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap";
const chipOff = "border-border-strong bg-background text-ink hover:bg-muted";
const chipOn = "border-primary bg-brand-subtle text-primary";
// radio chip: checked state styled from the hidden input
const radioChip = `${chipBase} ${chipOff} has-checked:border-primary has-checked:bg-brand-subtle has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-ring`;
const checkbox = "accent-primary size-5 shrink-0 cursor-pointer";
const field =
  "border-border-strong focus-within:border-ring text-ink flex h-10 items-center rounded-md border px-3 text-sm";

type Query = Record<string, string>;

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
  checked,
}: {
  name: string;
  value: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className="text-ink flex cursor-pointer items-center gap-2.5 text-sm">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className={checkbox}
      />
      <span className="flex-1">{label}</span>
    </label>
  );
}

const money = (v?: string) => (v ? Number(v).toLocaleString("id-ID") : "");

function FilterPanel({ query, campuses }: { query: Query; campuses: Campus[] }) {
  const facilities = new Set(query.facilities?.split(",") ?? []);
  return (
    <FilterForm className="peer bg-background flex w-full shrink-0 flex-col gap-6 rounded-lg border p-4 lg:w-[320px] lg:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-ink text-xl leading-7 font-semibold">Filter</h2>
        <ResetButton className={buttonVariants({ variant: "ghost" })} />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 text-sm font-semibold">Tipe kos</legend>
        <div className="flex flex-wrap gap-2">
          <RadioChip name="gender" value="" label="Semua" checked={!query.gender} />
          <RadioChip name="gender" value="putri" label="Putri" checked={query.gender === "putri"} />
          <RadioChip name="gender" value="putra" label="Putra" checked={query.gender === "putra"} />
          <RadioChip
            name="gender"
            value="campur"
            label="Campur"
            checked={query.gender === "campur"}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 text-sm font-semibold">Harga all-in per bulan</legend>
        <div className="flex gap-2">
          {[
            ["priceMin", "Harga minimum", "Min"],
            ["priceMax", "Harga maksimum", "Maks"],
          ].map(([name, label, placeholder]) => (
            <label key={name} className={`${field} flex-1`}>
              <span aria-hidden>Rp</span>
              <span className="sr-only">{label}</span>
              <input
                name={name}
                inputMode="numeric"
                placeholder={placeholder}
                defaultValue={money(query[name])}
                className="w-full min-w-0 pl-1 outline-none"
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 text-sm font-semibold">Dekat kampus</legend>
        <label className={field}>
          <span className="sr-only">Kampus</span>
          <select
            name="campusId"
            defaultValue={query.campusId ?? ""}
            className="w-full cursor-pointer bg-transparent outline-none"
          >
            <option value="">Semua kampus</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id} title={c.name}>
                {c.shortName}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-3" disabled={!query.campusId}>
        <legend className="text-ink mb-3 text-sm font-semibold">Jarak maksimal</legend>
        <div className="flex flex-wrap gap-2">
          <RadioChip name="maxDistanceKm" value="" label="Semua" checked={!query.maxDistanceKm} />
          {["1", "2", "3"].map((km) => (
            <RadioChip
              key={km}
              name="maxDistanceKm"
              value={km}
              label={`${km} km`}
              checked={query.maxDistanceKm === km}
            />
          ))}
        </div>
        {!query.campusId && (
          <p className="text-muted-foreground text-xs">Pilih kampus dulu buat pakai jarak.</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 text-sm font-semibold">Fasilitas</legend>
        <FilterCheckbox
          name="cookingAllowed"
          value="true"
          label="Boleh masak"
          checked={query.cookingAllowed === "true"}
        />
        {FILTER_FACILITIES.map((f) => (
          <FilterCheckbox
            key={f}
            name="facilities"
            value={f}
            label={FACILITY_LABELS[f]}
            checked={facilities.has(f)}
          />
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 text-sm font-semibold">Pemilik</legend>
        <FilterCheckbox
          name="verifiedOnly"
          value="true"
          label="Cuma yang terverifikasi"
          checked={query.verifiedOnly === "true"}
        />
      </fieldset>
    </FilterForm>
  );
}

function Pagination({ query, page, total }: { query: Query; page: number; total: number }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const href = (n: number) => `/kos${toQueryString({ ...query, page: String(n) })}`;
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);
  return (
    <nav aria-label="Halaman" className="flex items-center gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} className={buttonVariants({ variant: "ghost" })}>
          <CaretLeft aria-hidden />
          Sebelumnya
        </Link>
      )}
      {numbers.map((n) =>
        n === page ? (
          <span key={n} aria-current="page" className={`${chipBase} ${chipOn}`}>
            <Check size={16} aria-hidden />
            {n}
          </span>
        ) : (
          <Link key={n} href={href(n)} className={`${chipBase} ${chipOff}`}>
            {n}
          </Link>
        ),
      )}
      {page < pages && (
        <Link href={href(page + 1)} className={buttonVariants({ variant: "ghost" })}>
          <CaretRight aria-hidden />
          Berikutnya
        </Link>
      )}
    </nav>
  );
}

function FilterView({
  query,
  campuses,
  result,
  invalid,
}: {
  query: Query;
  campuses: Campus[];
  result: Paginated<ApiListingCard>;
  invalid: boolean;
}) {
  const campus = campuses.find((c) => c.id === query.campusId);
  const sorts = SORTS.filter((s) => s.value !== "distance" || campus);
  const { page: _page, ...withoutPage } = query; // eslint-disable-line @typescript-eslint/no-unused-vars
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col items-stretch gap-8 px-4 pt-6 pb-16 lg:flex-row lg:items-start lg:px-20">
      <FilterPanel query={query} campuses={campuses} />

      {/* Dimmed while the filter form is applying a change (FilterForm sets aria-busy). */}
      <section className="flex w-full min-w-0 flex-col gap-5 transition-opacity peer-aria-busy:pointer-events-none peer-aria-busy:opacity-50 lg:w-[928px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
              {result.total} kos ditemukan
            </h1>
            <p className="text-ink-soft text-sm">Hasil langsung berubah saat filter diganti.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SortSelect
              value={query.sort ?? ""}
              options={sorts}
              className={buttonVariants({ variant: "outline" })}
            />
            <Link
              href={`/kos${toQueryString(query)}`}
              aria-current="page"
              className={buttonVariants({ variant: "outline" })}
            >
              <List aria-hidden />
              Daftar
            </Link>
            <Link
              href={`/kos${toQueryString({ ...withoutPage, view: "peta" })}`}
              className={buttonVariants({ variant: "ghost" })}
            >
              <MapTrifold aria-hidden />
              Peta
            </Link>
          </div>
        </div>

        {invalid && (
          <Alert tone="warning" title="Sebagian filter di alamat halaman nggak valid">
            Filternya kami abaikan. Atur ulang lewat panel Filter.
          </Alert>
        )}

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

        {result.data.length ? (
          <Reveal className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((l) => (
              <ListingCard key={l.id} {...toCardProps(l, campus?.shortName)} />
            ))}
          </Reveal>
        ) : (
          <div className="bg-background flex flex-col items-center gap-2 rounded-lg border px-6 py-16 text-center">
            <p className="text-ink font-semibold">Belum ada kos yang cocok</p>
            <p className="text-ink-soft text-sm">
              Coba longgarkan filter, misalnya naikkan harga maksimum atau hapus beberapa fasilitas.
            </p>
          </div>
        )}

        <Pagination query={query} page={result.page} total={result.total} />
      </section>
    </main>
  );
}

/** Chips for the map bar, from the active filters. */
function activeFilterLabels(query: Query, campus?: Campus): string[] {
  const labels: string[] = [];
  if (query.gender) labels.push(GENDER_LABELS[query.gender as keyof typeof GENDER_LABELS]);
  if (query.priceMin) labels.push(`Min ${rupiah(Number(query.priceMin))}`);
  if (query.priceMax) labels.push(`Maks ${rupiah(Number(query.priceMax))}`);
  if (campus) {
    labels.push(
      query.maxDistanceKm
        ? `≤ ${formatKm(Number(query.maxDistanceKm))} dari ${campus.shortName}`
        : `Dekat ${campus.shortName}`,
    );
  }
  if (query.cookingAllowed === "true") labels.push("Boleh masak");
  for (const f of query.facilities?.split(",") ?? []) {
    labels.push(FACILITY_LABELS[f as Facility] ?? f);
  }
  if (query.verifiedOnly === "true") labels.push("Terverifikasi");
  return labels;
}

function MapView({ query, campuses }: { query: Query; campuses: Campus[] }) {
  const campus = campuses.find((c) => c.id === query.campusId);
  const { page: _page, sort: _sort, ...mapQuery } = query; // eslint-disable-line @typescript-eslint/no-unused-vars
  return (
    <main className="flex flex-col">
      <div className="bg-background/70 flex flex-wrap items-center gap-2 border-b px-4 py-3 lg:px-20">
        <Link
          href={`/kos${toQueryString(query)}`}
          className={buttonVariants({ variant: "outline" })}
        >
          <SlidersHorizontal aria-hidden />
          Semua filter
        </Link>
        {activeFilterLabels(query, campus).map((f) => (
          <span key={f} className={`${chipBase} ${chipOn}`}>
            <Check size={16} aria-hidden />
            {f}
          </span>
        ))}
        <Link
          href={`/kos${toQueryString(query)}`}
          className={`${buttonVariants({ variant: "ghost" })} ml-auto`}
        >
          <List aria-hidden />
          Daftar
        </Link>
      </div>
      <KosMapLoader query={mapQuery} campusShort={campus?.shortName} />
    </main>
  );
}

async function View({ searchParams }: { searchParams: PageProps<"/kos">["searchParams"] }) {
  const raw = await searchParams;
  const db = await sessionDb();
  const campuses = await listCampuses(db);

  let query = toListingQuery(raw);
  let parsed = listingSearchQuerySchema.safeParse({ ...query, pageSize: String(PAGE_SIZE) });
  let invalid = false;
  if (!parsed.success || (query.campusId && !campuses.some((c) => c.id === query.campusId))) {
    invalid = true;
    query = {};
    parsed = listingSearchQuerySchema.safeParse({ pageSize: String(PAGE_SIZE) });
  }

  if (raw.view === "peta") return <MapView query={query} campuses={campuses} />;

  const { page, pageSize, ...filters } = parsed.data!;
  let result: Paginated<ApiListingCard>;
  try {
    result = await searchListings(db, filters, page, pageSize);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 422) throw err;
    invalid = true;
    query = {};
    result = await searchListings(db, {}, 1, PAGE_SIZE);
  }
  return <FilterView query={query} campuses={campuses} result={result} invalid={invalid} />;
}

export default function Page({ searchParams }: PageProps<"/kos">) {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      {/* Cache Components: request data (searchParams, cookies) must be read inside <Suspense> */}
      <Suspense fallback={<PageLoader />}>
        <View searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
