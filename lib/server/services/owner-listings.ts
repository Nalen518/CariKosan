import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import {
  MAX_PHOTOS_PER_LISTING,
  PHOTO_TYPES,
  REQUIRED_FOR_SUBMIT,
  type Availability,
  type ListingInput,
  type OwnerListing,
} from "@/lib/contracts/listings";
import { ApiError } from "@/lib/server/http";
import { must } from "@/lib/server/db";
import type { Caller, Db } from "@/lib/server/auth";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { campusDistances } from "@/lib/server/services/listings";
import {
  toOwnerListing,
  type ListingRow,
  type PhotoRow,
} from "@/lib/server/services/listing-mapper";

const BUCKET = "listing-photos";
/** Supabase signed upload URLs are valid for 2 hours. */
const UPLOAD_URL_TTL_MS = 2 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Input → columns
// ---------------------------------------------------------------------------

async function areaId(db: Db, name: string): Promise<string> {
  const row = must(await db.from("areas").select("id").eq("name", name).maybeSingle());
  if (!row) {
    throw new ApiError(422, "VALIDATION_FAILED", "unknown area", [
      { field: "area", message: "must be one of GET /areas" },
    ]);
  }
  return row.id;
}

/** EWKT accepted by PostGIS for a geography(point) column. */
const point = (p: { lat: number; lng: number }) => `SRID=4326;POINT(${p.lng} ${p.lat})`;

/** Maps an OWN-02/04 body to listing columns. Only the fields present are set. */
export async function toColumns(db: Db, input: ListingInput): Promise<TablesUpdate<"listings">> {
  const c: TablesUpdate<"listings"> = {};
  if (input.kosName !== undefined) c.kos_name = input.kosName;
  if (input.title !== undefined) c.title = input.title;
  if (input.description !== undefined) c.description = input.description;
  if (input.area !== undefined) c.area_id = await areaId(db, input.area);
  if (input.address !== undefined) c.address = input.address;
  if (input.location !== undefined) c.location = point(input.location);
  if (input.gender !== undefined) c.gender = input.gender;
  if (input.totalRooms !== undefined) c.total_rooms = input.totalRooms;
  if (input.availableRooms !== undefined) c.available_rooms = input.availableRooms;
  if (input.price !== undefined) {
    const p = input.price;
    Object.assign(c, {
      rent: p.rent,
      electricity_mode: p.electricity.mode,
      electricity_amount: p.electricity.amount,
      water_mode: p.water.mode,
      water_amount: p.water.amount,
      wifi_mode: p.wifi.mode,
      wifi_amount: p.wifi.amount,
      cleaning_mode: p.cleaning.mode,
      cleaning_amount: p.cleaning.amount,
      deposit: p.deposit,
    });
  }
  if (input.facilities !== undefined) c.facilities = [...new Set(input.facilities)];
  if (input.rules !== undefined) {
    Object.assign(c, {
      cooking_allowed: input.rules.cookingAllowed,
      curfew: input.rules.curfew,
      guest_policy: input.rules.guestPolicy,
      pets_allowed: input.rules.petsAllowed,
    });
  }
  return c;
}

/** OWN-05 completeness check: names the missing contract fields. */
export function missingForSubmit(l: OwnerListing): string[] {
  return REQUIRED_FOR_SUBMIT.filter((f) => l[f] == null || l[f] === "");
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

async function photosOf(db: Db, listingId: string): Promise<PhotoRow[]> {
  return must(
    await db
      .from("listing_photos")
      .select("id, storage_path, sort_order, approved")
      .eq("listing_id", listingId)
      .order("sort_order")
      .order("created_at"),
  );
}

/** The caller's own listing row, or 404 (not visible to this caller, §1.7). */
async function ownRow(caller: Caller, id: string): Promise<ListingRow> {
  const row = must(
    await caller.db
      .from("listing_rows")
      .select("*")
      .eq("id", id)
      .eq("owner_id", caller.userId)
      .maybeSingle(),
  );
  if (!row) throw new ApiError(404, "NOT_FOUND");
  return row;
}

async function ownerListing(caller: Caller, row: ListingRow): Promise<OwnerListing> {
  const [photos, distances] = await Promise.all([
    photosOf(caller.db, row.id!),
    campusDistances(caller.db, row.id!),
  ]);
  return toOwnerListing(row, photos, distances.slice(0, 5));
}

/** OWN-03 */
export async function getOwnListing(caller: Caller, id: string): Promise<OwnerListing> {
  return ownerListing(caller, await ownRow(caller, id));
}

/** OWN-01: own listings, any status, newest first. */
export async function listOwnListings(
  caller: Caller,
  page: number,
  pageSize: number,
): Promise<Paginated<OwnerListing>> {
  const from = (page - 1) * pageSize;
  const res = await caller.db
    .from("listing_rows")
    .select("*", { count: "exact" })
    .eq("owner_id", caller.userId)
    .order("updated_at", { ascending: false })
    .range(from, from + pageSize - 1);
  const rows = must(res);
  return {
    data: await Promise.all(rows.map((r) => ownerListing(caller, r))),
    page,
    pageSize,
    total: res.count ?? rows.length,
  };
}

// ---------------------------------------------------------------------------
// Writes (session client: RLS + guard triggers enforce ownership and state rules)
// ---------------------------------------------------------------------------

/** OWN-02: always created as a draft. */
export async function createListing(caller: Caller, input: ListingInput): Promise<OwnerListing> {
  const cols = await toColumns(caller.db, input);
  const created = must(
    await caller.db
      .from("listings")
      .insert({ ...cols, owner_id: caller.userId })
      .select("id")
      .single(),
  );
  return getOwnListing(caller, created.id);
}

/**
 * OWN-04. Re-moderation of an active listing (content change → pending_review) happens in the
 * listings_guard trigger, so it cannot be skipped.
 */
export async function updateListing(
  caller: Caller,
  id: string,
  input: ListingInput,
): Promise<OwnerListing> {
  const current = await ownRow(caller, id);
  const cols = await toColumns(caller.db, input);
  // available ≤ total must also hold against the stored value when only one side is sent.
  const total = cols.total_rooms ?? current.total_rooms;
  const available = cols.available_rooms ?? current.available_rooms;
  if (total != null && available != null && available > total) {
    throw new ApiError(422, "VALIDATION_FAILED", "availableRooms must be ≤ totalRooms", [
      { field: "availableRooms", message: "must be ≤ totalRooms" },
    ]);
  }
  if (Object.keys(cols).length) {
    must(await caller.db.from("listings").update(cols).eq("id", id));
  }
  return getOwnListing(caller, id);
}

/** OWN-05: draft/rejected → pending_review. Needs every required field and ≥ 3 photos. */
export async function submitListing(caller: Caller, id: string): Promise<OwnerListing> {
  const listing = await getOwnListing(caller, id);
  if (!["draft", "rejected"].includes(listing.status)) {
    throw new ApiError(409, "INVALID_STATE", `cannot submit a listing that is ${listing.status}`);
  }
  const missing = missingForSubmit(listing);
  const errors = missing.map((field) => ({ field, message: "required" }));
  if (listing.photos.length < 3) errors.push({ field: "photos", message: "at least 3 photos" });
  if (errors.length) throw new ApiError(422, "NOT_ELIGIBLE", "listing is not complete", errors);

  must(await caller.db.from("listings").update({ status: "pending_review" }).eq("id", id));
  return getOwnListing(caller, id);
}

/** OWN-06: active ↔ inactive only. */
export async function setListingStatus(
  caller: Caller,
  id: string,
  status: "active" | "inactive",
): Promise<OwnerListing> {
  const current = await ownRow(caller, id);
  if (!["active", "inactive"].includes(current.status!)) {
    throw new ApiError(409, "INVALID_STATE", `cannot change status from ${current.status}`);
  }
  if (current.status !== status) {
    must(await caller.db.from("listings").update({ status }).eq("id", id));
  }
  return getOwnListing(caller, id);
}

// ---------------------------------------------------------------------------
// Photos (OWN-07…10). Files go straight to Storage via signed URLs (C-3); the URLs are signed
// with the service role ("storage signing", §6) after the ownership check.
// ---------------------------------------------------------------------------

/** OWN-07 */
export async function photoUploadUrls(
  caller: Caller,
  admin: Db,
  id: string,
  files: { contentType: keyof typeof PHOTO_TYPES; sizeBytes: number }[],
) {
  await ownRow(caller, id);
  const existing = (await photosOf(caller.db, id)).length;
  if (existing + files.length > MAX_PHOTOS_PER_LISTING) {
    throw new ApiError(
      422,
      "VALIDATION_FAILED",
      `max ${MAX_PHOTOS_PER_LISTING} photos per listing`,
      [{ field: "files", message: `max ${MAX_PHOTOS_PER_LISTING - existing} more` }],
    );
  }
  const expiresAt = new Date(Date.now() + UPLOAD_URL_TTL_MS).toISOString();
  const uploads = await Promise.all(
    files.map(async (f) => {
      // Server-generated file name (NFR-SEC-08).
      const path = `listings/${id}/${crypto.randomUUID()}.${PHOTO_TYPES[f.contentType]}`;
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) throw new ApiError(500, "INTERNAL_ERROR");
      return { path, signedUrl: data.signedUrl, token: data.token, expiresAt };
    }),
  );
  return { uploads };
}

/** OWN-08: checks each object exists under this listing's folder, then creates the photo rows. */
export async function registerPhotos(caller: Caller, admin: Db, id: string, paths: string[]) {
  await ownRow(caller, id);
  const unique = [...new Set(paths)];
  const prefix = `listings/${id}/`;
  const bad = unique.filter((p) => !p.startsWith(prefix) || p.slice(prefix.length).includes("/"));
  if (bad.length) {
    throw new ApiError(
      422,
      "VALIDATION_FAILED",
      "path does not belong to this listing",
      bad.map((p) => ({ field: "paths", message: p })),
    );
  }
  const checks = await Promise.all(unique.map((p) => admin.storage.from(BUCKET).exists(p)));
  const missing = unique.filter((_, i) => !checks[i]!.data);
  if (missing.length) {
    throw new ApiError(
      422,
      "VALIDATION_FAILED",
      "file not uploaded",
      missing.map((p) => ({ field: "paths", message: p })),
    );
  }

  const photos = await photosOf(caller.db, id);
  const known = new Set(photos.map((p) => p.storage_path));
  const fresh = unique.filter((p) => !known.has(p));
  if (photos.length + fresh.length > MAX_PHOTOS_PER_LISTING) {
    throw new ApiError(
      422,
      "VALIDATION_FAILED",
      `max ${MAX_PHOTOS_PER_LISTING} photos per listing`,
    );
  }
  const next = photos.reduce((m, p) => Math.max(m, p.sort_order + 1), 0);
  if (fresh.length) {
    must(
      await caller.db
        .from("listing_photos")
        .insert(
          fresh.map((storage_path, i) => ({ listing_id: id, storage_path, sort_order: next + i })),
        ),
      { uniqueViolation: "VALIDATION_FAILED" },
    );
  }
  return getOwnListing(caller, id);
}

/** OWN-09: the full list of this listing's photo ids in display order (first = cover). */
export async function reorderPhotos(caller: Caller, id: string, photoIds: string[]) {
  await ownRow(caller, id);
  const photos = await photosOf(caller.db, id);
  const ids = new Set(photos.map((p) => p.id));
  if (
    photoIds.length !== ids.size ||
    new Set(photoIds).size !== ids.size ||
    photoIds.some((p) => !ids.has(p))
  ) {
    throw new ApiError(
      422,
      "VALIDATION_FAILED",
      "photoIds must list every photo of this listing exactly once",
    );
  }
  await Promise.all(
    photoIds.map(async (pid, i) =>
      must(
        await caller.db
          .from("listing_photos")
          .update({ sort_order: i })
          .eq("id", pid)
          .eq("listing_id", id),
      ),
    ),
  );
  return getOwnListing(caller, id);
}

/** OWN-10: removes the row (an active listing goes back to moderation) and the stored file. */
export async function deletePhoto(caller: Caller, admin: Db, id: string, photoId: string) {
  await ownRow(caller, id);
  const photo = must(
    await caller.db
      .from("listing_photos")
      .select("id, storage_path")
      .eq("id", photoId)
      .eq("listing_id", id)
      .maybeSingle(),
  );
  if (!photo) throw new ApiError(404, "NOT_FOUND");
  must(await caller.db.from("listing_photos").delete().eq("id", photoId));
  const { error } = await admin.storage.from(BUCKET).remove([photo.storage_path]);
  // The row is gone, so the photo is no longer used; an orphan file is swept by JOB-03.
  if (error) console.error("photo object delete failed", { code: error.name });
}

// ---------------------------------------------------------------------------
// Availability (OWN-11/12, D-1)
// ---------------------------------------------------------------------------

const hhmm = (t: string) => t.slice(0, 5);

/** OWN-11. Defaults (30-minute slots, no hours) until the owner sets them. */
export async function getAvailability(caller: Caller): Promise<Availability> {
  return readAvailability(caller.db, caller.userId);
}

/** An owner's availability (D-1), or the defaults when not set yet. Also used by VW-01. */
export async function readAvailability(db: Db, ownerId: string): Promise<Availability> {
  const row = must(
    await db.from("owner_availability").select("*").eq("owner_id", ownerId).maybeSingle(),
  );
  if (!row) return { slotMinutes: 30, weekly: [], blockedDates: [] };
  return {
    slotMinutes: row.slot_minutes,
    weekly: (row.weekly as Availability["weekly"]).map((w) => ({
      ...w,
      start: hhmm(w.start),
      end: hhmm(w.end),
    })),
    blockedDates: [...row.blocked_dates].sort(),
  };
}

/** OWN-12: replaces weekly hours and blocked dates. */
export async function putAvailability(caller: Caller, a: Availability): Promise<Availability> {
  const weekly = [...a.weekly].sort(
    (x, y) => x.weekday - y.weekday || x.start.localeCompare(y.start),
  );
  for (let i = 1; i < weekly.length; i++) {
    const prev = weekly[i - 1]!;
    const cur = weekly[i]!;
    if (prev.weekday === cur.weekday && cur.start < prev.end) {
      throw new ApiError(422, "VALIDATION_FAILED", "weekly hours overlap", [
        { field: `weekly.${i}`, message: "overlaps another range on the same day" },
      ]);
    }
  }
  const values = {
    slot_minutes: a.slotMinutes,
    weekly,
    blocked_dates: [...new Set(a.blockedDates)].sort(),
  };
  // Update-then-insert (not upsert): owner_id is not an updatable column for clients.
  const updated = must(
    await caller.db
      .from("owner_availability")
      .update(values)
      .eq("owner_id", caller.userId)
      .select("owner_id"),
  );
  if (!updated.length) {
    must(await caller.db.from("owner_availability").insert({ owner_id: caller.userId, ...values }));
  }
  return getAvailability(caller);
}
