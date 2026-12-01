import { rupiah } from "@/lib/pricing";
import type { ListingCard as ApiListingCard } from "@/lib/contracts/listings";
import { GENDER_LABELS, facilitySummary, includedNote, placeLine } from "@/lib/listing-labels";
import Link from "next/link";
import {
  Heart,
  House,
  MapPin,
  ShieldCheck,
  ShieldWarning,
  Star,
  User,
} from "@phosphor-icons/react/dist/ssr";

export type ListingCardProps = {
  id: string;
  name: string;
  kind: string; // "Kos Putri" / "Kos Putra" / "Kos Campur"
  location: string;
  facilities: string;
  rating: number | null; // null = no verified-stay reviews yet
  reviewCount: number;
  monthlyTotal: number;
  includedNote?: string | null;
  coverPhotoUrl?: string | null;
  verified?: boolean;
  saved?: boolean;
};

/** ListingCard (API §2) → card props. `campusShort` adds "x km dari FT UGM" when a campus is chosen. */
export function toCardProps(l: ApiListingCard, campusShort?: string): ListingCardProps {
  return {
    id: l.id,
    name: l.kosName,
    kind: GENDER_LABELS[l.gender],
    location: placeLine(l, campusShort),
    facilities: facilitySummary(l.facilities),
    rating: l.rating.average,
    reviewCount: l.rating.count,
    monthlyTotal: l.price.monthlyTotal,
    includedNote: includedNote(l.includedFees),
    coverPhotoUrl: l.coverPhotoUrl,
    verified: l.ownerVerified,
  };
}

// Width comes from the parent grid (Figma: 296 in a 4-col row, 400 in a 2-col row).
export function ListingCard({ verified = true, saved = false, ...p }: ListingCardProps) {
  return (
    <article className="bg-card relative flex flex-col overflow-hidden rounded-lg border shadow-sm">
      <div className="bg-placeholder relative grid h-[196px] place-items-center">
        {p.coverPhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL, sized by CSS
          <img
            src={p.coverPhotoUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <House size={32} className="text-icon" aria-hidden />
        )}
        {verified ? (
          <span className="bg-success-subtle text-success absolute top-3 left-3 z-10 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
            <ShieldCheck size={14} className="text-success-icon" aria-hidden />
            Terverifikasi
          </span>
        ) : (
          // FR-LST-03: unverified owner + tooltip. shortcut: native title tooltip, swap for a styled one if Figma adds it
          <span
            title="Pemilik kos ini belum lolos cek KTP oleh tim CariKosan."
            className="bg-muted text-ink-soft absolute top-3 left-3 z-10 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium"
          >
            <ShieldWarning size={14} aria-hidden />
            Belum diverifikasi
          </span>
        )}
        <button
          type="button"
          aria-label={`Simpan ${p.name}`}
          aria-pressed={saved}
          className="bg-background hover:bg-muted absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full shadow-sm"
        >
          <Heart
            size={18}
            weight={saved ? "fill" : "regular"}
            className={saved ? "text-primary" : "text-icon"}
          />
        </button>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <span className="bg-muted text-ink-soft flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
          <User size={14} aria-hidden />
          {p.kind}
        </span>
        <h3 className="text-ink leading-6 font-semibold">
          {/* stretched link: whole card opens the listing, the save button stays separate */}
          <Link href={`/kos/${p.id}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <p className="text-ink-soft flex items-center gap-1 text-xs">
          <MapPin size={14} aria-hidden />
          {p.location}
        </p>
        {p.facilities && <p className="text-muted-foreground text-xs">{p.facilities}</p>}
        <p className="flex items-center gap-1">
          <Star size={14} weight="fill" className="text-rating" aria-hidden />
          {p.rating == null ? (
            <span className="text-muted-foreground text-xs">Belum ada ulasan penghuni</span>
          ) : (
            <>
              <span className="text-ink text-sm font-semibold">
                {p.rating.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </span>
              <span className="text-muted-foreground text-xs">
                ({p.reviewCount} ulasan penghuni)
              </span>
            </>
          )}
        </p>
        <hr />
        <div className="flex flex-col gap-0.5">
          <p className="flex items-baseline gap-1">
            <span className="text-ink text-lg leading-6 font-bold">{rupiah(p.monthlyTotal)}</span>
            <span className="text-muted-foreground text-xs">/bulan</span>
          </p>
          {p.includedNote && <p className="text-success text-xs">{p.includedNote}</p>}
        </div>
      </div>
    </article>
  );
}
