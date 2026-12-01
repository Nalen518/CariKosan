import "server-only";
import { publicEnv } from "@/lib/env";
import {
  FEE_KEYS,
  type FeeKey,
  type Facility,
  type Fee,
  type HouseRules,
  type ListingCard,
  type ListingDetail,
  type OwnerListing,
  type PriceBreakdown,
} from "@/lib/contracts/listings";
import type { Tables } from "@/lib/supabase/database.types";

export type ListingRow = Tables<"listing_rows">;
export type PhotoRow = Pick<
  Tables<"listing_photos">,
  "id" | "storage_path" | "sort_order" | "approved"
>;
export type CampusDistance = { campus_id: string; name: string; distance_km: number };

/** Public URL of an object in the public `listing-photos` bucket. */
export function photoUrl(path: string): string {
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/listing-photos/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Distances are shown with one decimal ("1,2 km"). */
export const roundKm = (km: number | null | undefined) =>
  km == null ? null : Math.round(km * 10) / 10;

const fee = (mode: Fee["mode"] | null, amount: number | null): Fee | null =>
  mode == null || amount == null ? null : { mode, amount };

/** Price breakdown, or null while a draft is incomplete. monthly_total is computed in SQL (BR-01). */
export function priceOf(r: ListingRow): PriceBreakdown | null {
  const electricity = fee(r.electricity_mode, r.electricity_amount);
  const water = fee(r.water_mode, r.water_amount);
  const wifi = fee(r.wifi_mode, r.wifi_amount);
  const cleaning = fee(r.cleaning_mode, r.cleaning_amount);
  if (
    r.rent == null ||
    r.deposit == null ||
    r.monthly_total == null ||
    !electricity ||
    !water ||
    !wifi ||
    !cleaning
  ) {
    return null;
  }
  return {
    rent: r.rent,
    electricity,
    water,
    wifi,
    cleaning,
    deposit: r.deposit,
    monthlyTotal: r.monthly_total,
  };
}

/** "22:00:00" → "22:00" */
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

export function rulesOf(r: ListingRow): HouseRules | null {
  if (r.cooking_allowed == null || r.guest_policy == null || r.pets_allowed == null) return null;
  return {
    cookingAllowed: r.cooking_allowed,
    curfew: hhmm(r.curfew),
    guestPolicy: r.guest_policy,
    petsAllowed: r.pets_allowed,
  };
}

export const rating = (r: ListingRow) => ({
  average: r.rating_avg == null ? null : Number(r.rating_avg),
  count: r.rating_count ?? 0,
});

const location = (r: ListingRow) =>
  r.lat == null || r.lng == null ? null : { lat: r.lat, lng: r.lng };

/** ListingCard (§2) — only for active listings, which are always complete. */
export function toCard(r: ListingRow, distanceKm: number | null = null): ListingCard {
  return {
    id: r.id!,
    title: r.title!,
    kosName: r.kos_name!,
    area: r.area_name!,
    gender: r.gender!,
    coverPhotoUrl: r.cover_path ? photoUrl(r.cover_path) : null,
    price: { rent: r.rent!, monthlyTotal: r.monthly_total! },
    distanceKm: roundKm(distanceKm),
    ownerVerified: r.owner_verified ?? false,
    rating: rating(r),
    availableRooms: r.available_rooms!,
    facilities: (r.facilities ?? []) as Facility[],
    includedFees: includedFees(r),
  };
}

/** Fee keys whose mode is "included" (part of the rent), in PriceBreakdown order. */
export function includedFees(r: ListingRow): FeeKey[] {
  const modes: Record<FeeKey, Fee["mode"] | null> = {
    electricity: r.electricity_mode,
    water: r.water_mode,
    wifi: r.wifi_mode,
    cleaning: r.cleaning_mode,
  };
  return FEE_KEYS.filter((k) => modes[k] === "included");
}

const nearby = (d: CampusDistance[]) =>
  d.map((c) => ({ campusId: c.campus_id, name: c.name, distanceKm: roundKm(c.distance_km)! }));

/** ListingDetail (LST-04). Photos must already be filtered to approved ones. */
export function toDetail(
  r: ListingRow,
  photos: PhotoRow[],
  distances: CampusDistance[],
  campusId?: string,
): ListingDetail {
  const card = toCard(r, distances.find((d) => d.campus_id === campusId)?.distance_km ?? null);
  return {
    ...card,
    description: r.description!,
    address: r.address!,
    location: location(r)!,
    photos: photos.map((p) => ({ id: p.id, url: photoUrl(p.storage_path), order: p.sort_order })),
    price: priceOf(r)!,
    facilities: (r.facilities ?? []) as Facility[],
    rules: rulesOf(r)!,
    totalRooms: r.total_rooms!,
    owner: {
      id: r.owner_id!,
      displayName: r.owner_display_name ?? "Pengguna terhapus",
      verified: r.owner_verified ?? false,
      verifiedAt: r.owner_verified_at,
    },
    nearbyCampuses: nearby(distances),
    updatedAt: r.updated_at!,
  };
}

/** OwnerListing (OWN-01/03): any status; includes unapproved photos and the moderation note. */
export function toOwnerListing(
  r: ListingRow,
  photos: PhotoRow[],
  distances: CampusDistance[],
): OwnerListing {
  return {
    id: r.id!,
    status: r.status!,
    moderationNote: r.moderation_note,
    kosName: r.kos_name,
    title: r.title,
    description: r.description,
    area: r.area_name,
    address: r.address,
    location: location(r),
    gender: r.gender,
    totalRooms: r.total_rooms,
    availableRooms: r.available_rooms,
    price: priceOf(r),
    facilities: (r.facilities ?? []) as Facility[],
    rules: rulesOf(r),
    coverPhotoUrl: r.cover_path ? photoUrl(r.cover_path) : null,
    photos: photos.map((p) => ({
      id: p.id,
      url: photoUrl(p.storage_path),
      order: p.sort_order,
      approved: p.approved,
    })),
    ownerVerified: r.owner_verified ?? false,
    rating: rating(r),
    nearbyCampuses: nearby(distances),
    submittedAt: r.submitted_at,
    createdAt: r.created_at!,
    updatedAt: r.updated_at!,
  };
}
