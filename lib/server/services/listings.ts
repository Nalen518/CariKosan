import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import type { ListingCard, ListingDetail, ListingFilters } from "@/lib/contracts/listings";
import { ApiError } from "@/lib/server/http";
import { must } from "@/lib/server/db";
import type { Db } from "@/lib/server/auth";
import {
  toCard,
  toDetail,
  type CampusDistance,
  type ListingRow,
} from "@/lib/server/services/listing-mapper";

/** Escape LIKE wildcards in the free-text `q` filter. */
const likeSafe = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Filters (LST-01 shape) → search_listings() arguments. */
export function searchArgs(f: ListingFilters) {
  return {
    p_price_min: f.priceMin,
    p_price_max: f.priceMax,
    p_areas: f.area?.length ? f.area : undefined,
    p_gender: f.gender,
    p_facilities: f.facilities?.length ? f.facilities : undefined,
    p_cooking_allowed: f.cookingAllowed,
    p_no_curfew: f.noCurfew,
    p_campus_id: f.campusId,
    p_max_distance_km: f.maxDistanceKm,
    p_verified_only: f.verifiedOnly,
    p_q: f.q ? likeSafe(f.q) : undefined,
    p_sort: f.sort,
  };
}

/** An unknown campusId would silently match nothing; tell the caller instead. */
async function assertCampus(db: Db, campusId: string | undefined) {
  if (!campusId) return;
  const found = must(await db.from("campuses").select("id").eq("id", campusId).maybeSingle());
  if (!found) {
    throw new ApiError(422, "VALIDATION_FAILED", "unknown campusId", [
      { field: "campusId", message: "unknown campus" },
    ]);
  }
}

/** Rows from listing_rows for these ids, in the given order. */
async function rowsInOrder(db: Db, ids: string[]): Promise<ListingRow[]> {
  if (!ids.length) return [];
  const rows = must(await db.from("listing_rows").select("*").in("id", ids));
  const byId = new Map(rows.map((r) => [r.id!, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is ListingRow => Boolean(r));
}

/** LST-01 — also used by AI-01 so the AI sees exactly the same results (FR-AI-S-04). */
export async function searchListings(
  db: Db,
  filters: ListingFilters,
  page: number,
  pageSize: number,
): Promise<Paginated<ListingCard>> {
  await assertCampus(db, filters.campusId);
  const hits = must(
    await db.rpc("search_listings", {
      ...searchArgs(filters),
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    }),
  );
  const distance = new Map(hits.map((h) => [h.id, h.distance_km]));
  const rows = await rowsInOrder(
    db,
    hits.map((h) => h.id),
  );
  return {
    data: rows.map((r) => toCard(r, distance.get(r.id!) ?? null)),
    page,
    pageSize,
    total: Number(hits[0]?.total_count ?? 0),
  };
}

/** Cards for specific active listings (favorites, compare, AI), keeping the given order. */
export async function cardsByIds(db: Db, ids: string[], campusId?: string): Promise<ListingCard[]> {
  if (!ids.length) return [];
  const hits = must(
    await db.rpc("search_listings", { p_ids: ids, p_campus_id: campusId, p_limit: ids.length }),
  );
  const distance = new Map(hits.map((h) => [h.id, h.distance_km]));
  const active = ids.filter((id) => distance.has(id));
  return (await rowsInOrder(db, active)).map((r) => toCard(r, distance.get(r.id!) ?? null));
}

/** LST-02 (D-3): max 8. */
export async function featuredListings(db: Db): Promise<ListingCard[]> {
  const ids = must(await db.rpc("featured_listings", { p_limit: 8 }));
  return (await rowsInOrder(db, ids)).map((r) => toCard(r));
}

export const MAX_MAP_PINS = 300;

/** LST-03: pins inside the bounding box, max 300. */
export async function mapPins(
  db: Db,
  bbox: [number, number, number, number],
  filters: ListingFilters,
) {
  await assertCampus(db, filters.campusId);
  const hits = must(
    await db.rpc("search_listings", {
      ...searchArgs(filters),
      p_bbox: bbox,
      p_limit: MAX_MAP_PINS,
    }),
  );
  const rows = await rowsInOrder(
    db,
    hits.map((h) => h.id),
  );
  return {
    data: rows.map((r) => ({
      id: r.id!,
      lat: r.lat!,
      lng: r.lng!,
      monthlyTotal: r.monthly_total!,
      gender: r.gender!,
      ownerVerified: r.owner_verified ?? false,
    })),
  };
}

/** Nearest campuses with distance (FR-LST-05). */
export async function campusDistances(db: Db, listingId: string): Promise<CampusDistance[]> {
  return must(await db.rpc("listing_campus_distances", { p_listing: listingId, p_limit: 50 }));
}

/** LST-04: 404 unless active (owners/admins use their own endpoints). */
export async function listingDetail(db: Db, id: string, campusId?: string): Promise<ListingDetail> {
  await assertCampus(db, campusId);
  const row = must(
    await db.from("listing_rows").select("*").eq("id", id).eq("status", "active").maybeSingle(),
  );
  if (!row) throw new ApiError(404, "NOT_FOUND");
  const [photos, distances] = await Promise.all([
    db
      .from("listing_photos")
      .select("id, storage_path, sort_order, approved")
      .eq("listing_id", id)
      .eq("approved", true) // FR-LST-04: only moderated photos are public
      .order("sort_order")
      .order("created_at"),
    campusDistances(db, id),
  ]);
  const all = distances;
  const shown = all.slice(0, NEARBY_CAMPUSES);
  // Keep the requested campus in the list even if it is not among the nearest few.
  const requested = campusId ? all.find((d) => d.campus_id === campusId) : undefined;
  if (requested && !shown.includes(requested)) shown.push(requested);
  return toDetail(row, must(photos), shown, campusId);
}

/** How many nearby campuses LST-04 lists. */
export const NEARBY_CAMPUSES = 5;
