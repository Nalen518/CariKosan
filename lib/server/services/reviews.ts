import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import type { CreateReview, MyReview, PublicReview, StayPeriod } from "@/lib/contracts/reviews";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import type { Tables } from "@/lib/supabase/database.types";

type ReviewRow = Tables<"review_rows">;

/** "2026-08-01" → "2026-08" (month precision, VW-10). */
const month = (d: string | null) => (d ? d.slice(0, 7) : null);

function stayOf(r: ReviewRow): StayPeriod | null {
  return r.stay_confirmed && r.stay_from
    ? { from: month(r.stay_from)!, to: month(r.stay_to) }
    : null;
}

const toPublic = (r: ReviewRow): PublicReview => ({
  id: r.id!,
  rating: r.rating!,
  text: r.text!,
  authorDisplayName: r.author_display_name ?? "Pengguna terhapus",
  verifiedStay: stayOf(r)!,
  createdAt: r.created_at!,
});

const toMine = (r: ReviewRow): MyReview => ({
  id: r.id!,
  listing: { id: r.listing_id!, title: r.listing_title! },
  rating: r.rating!,
  text: r.text!,
  status: r.status!,
  verifiedStay: stayOf(r),
  viewingId: r.viewing_id!,
  createdAt: r.created_at!,
  publishedAt: r.published_at,
});

/** REV-01: published (verified-stay) reviews of an active listing, newest first (BR-04). */
export async function listingReviews(
  db: Db,
  listingId: string,
  page: number,
  pageSize: number,
): Promise<Paginated<PublicReview>> {
  const listing = must(
    await db.from("listings").select("id").eq("id", listingId).eq("status", "active").maybeSingle(),
  );
  if (!listing) throw new ApiError(404, "NOT_FOUND");
  const from = (page - 1) * pageSize;
  const res = await db
    .from("review_rows")
    .select("*", { count: "exact" })
    .eq("listing_id", listingId)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(from, from + pageSize - 1);
  return { data: must(res).map(toPublic), page, pageSize, total: res.count ?? 0 };
}

/**
 * REV-02. Eligibility (own completed viewing of this listing) and the resulting status
 * (published / pending_stay) are enforced by the reviews_guard trigger.
 */
export async function createReview(
  caller: Caller,
  listingId: string,
  input: CreateReview,
): Promise<MyReview> {
  const row = must(
    await caller.db
      .from("reviews")
      .insert({
        listing_id: listingId,
        tenant_id: caller.userId,
        viewing_id: input.viewingId,
        rating: input.rating,
        text: input.text,
      })
      .select("id")
      .single(),
    { uniqueViolation: "ALREADY_REVIEWED" },
  );
  const full = must(await caller.db.from("review_rows").select("*").eq("id", row.id).single());
  return toMine(full);
}

/** REV-03: own reviews including `pending_stay`, newest first (FR-REV-04). */
export async function myReviews(
  caller: Caller,
  page: number,
  pageSize: number,
): Promise<Paginated<MyReview>> {
  const from = (page - 1) * pageSize;
  const res = await caller.db
    .from("review_rows")
    .select("*", { count: "exact" })
    .eq("tenant_id", caller.userId)
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  return { data: must(res).map(toMine), page, pageSize, total: res.count ?? 0 };
}
