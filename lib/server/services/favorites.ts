import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import type { CompareRow } from "@/lib/contracts/favorites";
import type { Facility, ListingCard } from "@/lib/contracts/listings";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { priceOf, rating, roundKm, rulesOf } from "@/lib/server/services/listing-mapper";
import { cardsByIds } from "@/lib/server/services/listings";

/** FAV-01: saved listings, newest first. Only active listings are shown (BR-02). */
export async function listFavorites(
  caller: Caller,
  page: number,
  pageSize: number,
): Promise<Paginated<ListingCard>> {
  const favs = must(
    await caller.db
      .from("favorites")
      .select("listing_id")
      .eq("tenant_id", caller.userId)
      .order("created_at", { ascending: false }),
  );
  const cards = await cardsByIds(
    caller.db,
    favs.map((f) => f.listing_id),
  );
  const start = (page - 1) * pageSize;
  return { data: cards.slice(start, start + pageSize), page, pageSize, total: cards.length };
}

/** FAV-02: idempotent save of an active listing. */
export async function saveFavorite(caller: Caller, listingId: string): Promise<void> {
  const listing = must(
    await caller.db
      .from("listings")
      .select("id")
      .eq("id", listingId)
      .eq("status", "active")
      .maybeSingle(),
  );
  if (!listing) throw new ApiError(404, "NOT_FOUND");
  must(
    await caller.db
      .from("favorites")
      .upsert(
        { tenant_id: caller.userId, listing_id: listingId },
        { onConflict: "tenant_id,listing_id", ignoreDuplicates: true },
      ),
  );
}

/** FAV-03: unsave (204 even if it was not saved). */
export async function removeFavorite(caller: Caller, listingId: string): Promise<void> {
  must(
    await caller.db
      .from("favorites")
      .delete()
      .eq("tenant_id", caller.userId)
      .eq("listing_id", listingId),
  );
}

/** FAV-04: side-by-side rows in the requested order; every listing must be active. */
export async function compareListings(
  db: Db,
  ids: string[],
  campusId?: string,
): Promise<{ data: CompareRow[] }> {
  if (campusId) {
    const campus = must(await db.from("campuses").select("id").eq("id", campusId).maybeSingle());
    if (!campus) {
      throw new ApiError(422, "VALIDATION_FAILED", "unknown campusId", [
        { field: "campusId", message: "unknown campus" },
      ]);
    }
  }
  const [hits, rows] = await Promise.all([
    db.rpc("search_listings", { p_ids: ids, p_campus_id: campusId, p_limit: ids.length }),
    db.from("listing_rows").select("*").in("id", ids).eq("status", "active"),
  ]);
  const distance = new Map(must(hits).map((h) => [h.id, h.distance_km]));
  const byId = new Map(must(rows).map((r) => [r.id!, r]));
  if (ids.some((id) => !byId.has(id))) throw new ApiError(404, "NOT_FOUND");
  return {
    data: ids.map((id) => {
      const r = byId.get(id)!;
      return {
        listingId: id,
        title: r.title!,
        price: priceOf(r)!,
        distanceKm: roundKm(distance.get(id) ?? null),
        facilities: (r.facilities ?? []) as Facility[],
        rules: rulesOf(r)!,
        ownerVerified: r.owner_verified ?? false,
        rating: rating(r),
      };
    }),
  };
}
