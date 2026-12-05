import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  Bed,
  Calendar,
  Car,
  CaretRight,
  Chat,
  Check,
  Columns,
  CookingPot,
  Desk,
  Flag,
  LockKey,
  Lockers,
  MapPin,
  Motorcycle,
  PawPrint,
  SecurityCamera,
  ShieldCheck,
  ShieldWarning,
  Shower,
  Snowflake,
  Star,
  Thermometer,
  User,
  Users,
  WashingMachine,
  WifiHigh,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { feeLabel, rupiah } from "@/lib/pricing";
import { SiteHeader } from "@/components/site-header";
import { SaveButton } from "@/components/save-button";
import { LocationMapLoader } from "@/components/location-map-loader";
import { buttonVariants } from "@/components/ui/button";
import { campusQuerySchema, type Facility, type HouseRules } from "@/lib/contracts/listings";
import {
  FACILITY_LABELS,
  GENDER_LABELS,
  formatKm,
  initials,
  stayLabel,
} from "@/lib/listing-labels";
import { sessionDb } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { listingDetail } from "@/lib/server/services/listings";
import { listingReviews } from "@/lib/server/services/reviews";
import { PageLoader } from "@/components/page-loader";

// Figma 03 Listing Detail. FR-LST-01 (badge, cost breakdown, ≥3 photos, facilities, rules),
// FR-LST-05 (location), FR-REV-03 (Verified Stay badge), UI-4 (tabs + actions). API LST-04, REV-01.
export const metadata: Metadata = { title: "Detail Kos" };

const card = "bg-background rounded-lg border p-6";
const REVIEWS_SHOWN = 5;

const FACILITY_ICONS: Record<Facility, Icon> = {
  ac: Snowflake,
  wifi: WifiHigh,
  kamar_mandi_dalam: Shower,
  water_heater: Thermometer,
  kasur: Bed,
  lemari: Lockers,
  meja: Desk,
  dapur: CookingPot,
  parkir_motor: Motorcycle,
  parkir_mobil: Car,
  laundry: WashingMachine,
  cctv: SecurityCamera,
};

const GUEST_LABELS: Record<HouseRules["guestPolicy"], string> = {
  none: "Tamu nggak boleh menginap",
  same_gender_only: "Tamu sesama jenis aja",
  any: "Tamu boleh menginap",
};

/** House rules shown next to the facilities, as in Figma ("Boleh masak", "Jam malam 22.00"). */
function ruleItems(r: HouseRules): { icon: Icon; label: string }[] {
  return [
    { icon: CookingPot, label: r.cookingAllowed ? "Boleh masak" : "Nggak boleh masak" },
    {
      icon: LockKey,
      label: r.curfew ? `Jam malam ${r.curfew.replace(":", ".")}` : "Bebas jam malam",
    },
    { icon: Users, label: GUEST_LABELS[r.guestPolicy] },
    { icon: PawPrint, label: r.petsAllowed ? "Boleh bawa hewan" : "Nggak boleh bawa hewan" },
  ];
}

const shortPrice = (n: number) =>
  `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt`;

async function Detail({ params, searchParams }: PageProps<"/kos/[id]">) {
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const campus = campusQuerySchema.safeParse({ campusId: sp.campusId });
  const campusId = campus.success ? campus.data.campusId : undefined;
  const allReviews = sp.ulasan === "semua";

  const db = await sessionDb();
  const load = (id: string, campus?: string) =>
    Promise.all([
      listingDetail(db, id, campus),
      listingReviews(db, id, 1, allReviews ? 50 : REVIEWS_SHOWN),
    ]);
  let listing, reviews;
  try {
    const id = uuidParam(rawId);
    [listing, reviews] = await load(id, campusId).catch((err) => {
      // An unknown campusId (422) just drops the distance instead of failing the page.
      if (err instanceof ApiError && err.status === 422) return load(id);
      throw err;
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound(); // unknown or inactive listing
    throw err;
  }

  const id = listing.id;
  const p = listing.price;
  const fees = [
    ["Listrik", p.electricity],
    ["Air", p.water],
    ["WiFi", p.wifi],
    ["Kebersihan", p.cleaning],
  ] as const;
  const nearest = listing.nearbyCampuses[0];
  const distanceText =
    listing.distanceKm != null
      ? `${formatKm(listing.distanceKm)} dari ${listing.nearbyCampuses.find((c) => c.campusId === campusId)?.name ?? "kampus"}`
      : nearest
        ? `${formatKm(nearest.distanceKm)} dari ${nearest.name}`
        : null;
  const [cover, ...rest] = listing.photos;
  const thumbs = rest.slice(0, 4);
  const owner = listing.owner;

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-6 pb-16 lg:px-20">
      <Link href="/kos" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
        Kembali ke pencarian
      </Link>

      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-2">
            {listing.ownerVerified ? (
              <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                Terverifikasi
              </span>
            ) : (
              <span
                title="Pemilik kos ini belum lolos cek KTP oleh tim CariKosan."
                className="bg-muted text-ink-soft flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium"
              >
                <ShieldWarning size={14} aria-hidden />
                Belum diverifikasi
              </span>
            )}
            <span className="bg-muted text-ink-soft flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
              <User size={14} aria-hidden />
              {GENDER_LABELS[listing.gender]}
            </span>
          </div>
          <h1 className="page-title">{listing.kosName}</h1>
          <p className="text-ink-soft">{listing.title}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <p className="text-ink-soft flex items-center gap-1.5">
              <MapPin size={18} aria-hidden />
              {listing.area}
              {distanceText && `, ${distanceText}`}
            </p>
            <p className="flex items-center gap-1.5">
              <Star size={18} weight="fill" className="text-rating" aria-hidden />
              {listing.rating.average == null ? (
                <span className="text-ink-soft">Belum ada ulasan penghuni</span>
              ) : (
                <>
                  <span className="text-ink font-semibold">
                    {listing.rating.average.toLocaleString("id-ID", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  <span className="text-ink-soft">dari {listing.rating.count} penghuni</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveButton
            listingId={id}
            name={listing.kosName}
            variant="button"
            className={buttonVariants({ variant: "outline" })}
          />
          <Link href={`/bandingkan?ids=${id}`} className={buttonVariants({ variant: "outline" })}>
            <Columns aria-hidden />
            Bandingkan
          </Link>
        </div>
      </div>

      <div className="grid h-[240px] grid-cols-1 grid-rows-2 gap-3 sm:h-[420px] sm:grid-cols-[2fr_1fr_1fr] lg:grid-cols-[760px_1fr_1fr]">
        <div className="bg-placeholder relative row-span-2 overflow-hidden rounded-lg">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
            <img
              src={cover.url}
              alt={`Foto utama ${listing.kosName}`}
              className="size-full object-cover"
            />
          )}
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-placeholder relative hidden overflow-hidden rounded-lg sm:block"
          >
            {thumbs[i] && (
              // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
              <img
                src={thumbs[i].url}
                alt={`Foto ${i + 2} ${listing.kosName}`}
                loading="lazy"
                className="size-full object-cover"
              />
            )}
            {i === 3 && listing.photos.length > 5 && (
              <span className="bg-background text-ink absolute right-3 bottom-3 rounded-md px-3 py-1.5 text-xs font-medium">
                {listing.photos.length} foto
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col items-stretch gap-8 lg:flex-row lg:items-start">
        <div className="flex w-full min-w-0 flex-col gap-6 lg:w-[848px]">
          <nav
            className="flex gap-6 overflow-x-auto border-b text-sm whitespace-nowrap"
            aria-label="Bagian listing"
          >
            <Link
              href="#ringkasan"
              aria-current="true"
              className="border-primary text-primary -mb-px border-b-2 pb-3 font-semibold"
            >
              Ringkasan
            </Link>
            <Link href="#ulasan" className="text-ink-soft hover:text-ink pb-3 font-medium">
              Ulasan ({reviews.total})
            </Link>
          </nav>

          <section id="ringkasan" className={`${card} flex flex-col gap-4`}>
            <h2 className="text-ink text-xl leading-7 font-semibold">Tentang kos ini</h2>
            <p className="text-ink-soft text-sm whitespace-pre-line">{listing.description}</p>
          </section>

          <section className={`${card} flex flex-col gap-4`}>
            <h2 className="text-ink text-xl leading-7 font-semibold">Fasilitas</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4">
              {listing.facilities.map((f) => {
                const Icon = FACILITY_ICONS[f];
                return (
                  <li key={f} className="text-ink flex items-center gap-3 text-sm">
                    <Icon size={24} className="text-icon" aria-hidden />
                    {FACILITY_LABELS[f]}
                  </li>
                );
              })}
              {ruleItems(listing.rules).map(({ icon: Icon, label }) => (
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
                {initials(owner.displayName)}
              </span>
              <div className="flex flex-col gap-1">
                <p className="flex items-center gap-2">
                  <span className="text-ink font-semibold">{owner.displayName}</span>
                  {owner.verified && (
                    <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                      <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                      KTP terverifikasi
                    </span>
                  )}
                </p>
                <p className="text-ink-soft text-sm">
                  {listing.totalRooms} kamar, {listing.availableRooms} masih kosong.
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
              {!allReviews && reviews.total > REVIEWS_SHOWN && (
                <Link
                  href={`/kos/${id}?ulasan=semua#ulasan`}
                  className={buttonVariants({ variant: "ghost" })}
                >
                  <CaretRight aria-hidden />
                  Lihat {reviews.total} ulasan
                </Link>
              )}
            </div>
            {reviews.data.length === 0 && (
              <p className="text-ink-soft text-sm">
                Belum ada ulasan. Ulasan cuma bisa ditulis penghuni yang beneran pernah ngekos di
                sini.
              </p>
            )}
            {reviews.data.map((r) => (
              <article key={r.id} className="flex flex-col gap-2 border-t pt-4">
                <p className="flex items-center gap-2.5">
                  <span className="text-ink text-sm font-semibold">{r.authorDisplayName}</span>
                  <span className="bg-success-subtle text-success flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                    <Check size={14} className="text-success-icon" aria-hidden />
                    {stayLabel(r.verifiedStay)}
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
            <div className="h-[220px]">
              <LocationMapLoader
                lat={listing.location.lat}
                lng={listing.location.lng}
                label={shortPrice(p.monthlyTotal)}
              />
            </div>
            {listing.nearbyCampuses.length > 0 && (
              <ul className="text-ink-soft flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {listing.nearbyCampuses.map((c) => (
                  <li key={c.campusId}>
                    {c.name}: {formatKm(c.distanceKm)}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted-foreground text-xs">
              Alamat lengkap dibagikan setelah viewing dikonfirmasi.
            </p>
          </section>
        </div>

        <aside className="flex w-full flex-col items-start gap-4 lg:w-[400px]">
          <section className={`${card} flex w-full flex-col gap-3 text-sm`}>
            <h2 className="text-ink text-base font-semibold">Biaya per bulan</h2>
            <p className="flex justify-between">
              <span className="text-ink-soft">Sewa kamar</span>
              <span className="text-ink">{rupiah(p.rent)}</span>
            </p>
            {fees.map(([label, fee]) => (
              <p key={label} className="flex justify-between">
                <span className="text-ink-soft">{label}</span>
                <span className="text-ink">{feeLabel(fee)}</span>
              </p>
            ))}
            <p className="flex justify-between border-t pt-3 leading-6">
              <span className="text-ink text-base font-semibold">Total per bulan</span>
              <span className="text-primary text-lg font-bold">{rupiah(p.monthlyTotal)}</span>
            </p>
            <p className="text-muted-foreground flex justify-between text-xs">
              <span>Deposit (sekali, balik lagi)</span>
              <span>{rupiah(p.deposit)}</span>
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
  );
}

export default function Page(props: PageProps<"/kos/[id]">) {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      {/* Cache Components: params/searchParams/cookies are read inside <Suspense> */}
      <Suspense fallback={<PageLoader />}>
        <Detail {...props} />
      </Suspense>
    </div>
  );
}
