import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import {
  MIN_LEAD_MINUTES,
  type CreateViewing,
  type Slot,
  type Viewing,
} from "@/lib/contracts/viewings";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { photoUrl } from "@/lib/server/services/listing-mapper";
import { readAvailability } from "@/lib/server/services/owner-listings";
import {
  addDays,
  daysInclusive,
  freeSlots,
  toWibIso,
  wibDate,
  type Busy,
} from "@/lib/server/slots";
import type { Tables, TablesInsert, TablesUpdate } from "@/lib/supabase/database.types";

type ViewingRow = Tables<"viewing_rows">;

export function toViewing(r: ViewingRow): Viewing {
  const pending = r.pending_reschedule as { proposedBy: "tenant" | "owner"; start: string } | null;
  return {
    id: r.id!,
    listing: {
      id: r.listing_id!,
      title: r.listing_title!,
      kosName: r.listing_kos_name!,
      area: r.listing_area,
      coverPhotoUrl: r.listing_cover_path ? photoUrl(r.listing_cover_path) : null,
    },
    tenant: { id: r.tenant_id!, displayName: r.tenant_display_name ?? "Pengguna terhapus" },
    start: toWibIso(r.start_at!),
    end: toWibIso(r.end_at!),
    status: r.status!,
    stayConfirmed: r.stay_confirmed ?? false,
    stay:
      r.stay_confirmed && r.stay_from
        ? { from: r.stay_from.slice(0, 7), to: r.stay_to ? r.stay_to.slice(0, 7) : null }
        : null,
    pendingReschedule: pending
      ? { proposedBy: pending.proposedBy, start: toWibIso(pending.start) }
      : null,
    inquiryId: r.inquiry_id,
    note: r.note,
    createdAt: r.created_at!,
  };
}

async function viewingById(db: Db, id: string): Promise<Viewing> {
  return toViewing(must(await db.from("viewing_rows").select("*").eq("id", id).single()));
}

/** Owner of an active listing, else 404 (BR-02). */
async function activeListingOwner(db: Db, listingId: string): Promise<string> {
  const l = must(
    await db
      .from("listing_rows")
      .select("owner_id")
      .eq("id", listingId)
      .eq("status", "active")
      .maybeSingle(),
  );
  if (!l?.owner_id) throw new ApiError(404, "NOT_FOUND");
  return l.owner_id;
}

/** Free slots for an owner between two WIB dates; `ignore` drops one viewing's own time (reschedule). */
export async function ownerFreeSlots(
  db: Db,
  ownerId: string,
  from: string,
  to: string,
  ignore?: { start: string; end: string },
) {
  const availability = await readAvailability(db, ownerId);
  const busyRows = must(
    await db.rpc("owner_busy_times", {
      p_owner: ownerId,
      p_from: new Date(`${from}T00:00:00+07:00`).toISOString(),
      p_to: new Date(`${addDays(to, 1)}T00:00:00+07:00`).toISOString(),
    }),
  );
  const busy: Busy[] = busyRows
    .filter(
      (b) =>
        !ignore ||
        Date.parse(b.start_at) !== Date.parse(ignore.start) ||
        Date.parse(b.end_at) !== Date.parse(ignore.end),
    )
    .map((b) => ({ start: new Date(b.start_at), end: new Date(b.end_at) }));
  return {
    slotMinutes: availability.slotMinutes,
    slots: freeSlots({
      availability,
      busy,
      from,
      to,
      now: new Date(),
      minLeadMinutes: MIN_LEAD_MINUTES,
    }),
  };
}

/** True when `start` is exactly one of the owner's free slots (BR-05). */
async function isFreeSlot(
  db: Db,
  ownerId: string,
  start: string,
  ignore?: { start: string; end: string },
): Promise<boolean> {
  const day = wibDate(new Date(start));
  const { slots } = await ownerFreeSlots(db, ownerId, day, day, ignore);
  return slots.some((s: Slot) => Date.parse(s.start) === Date.parse(start));
}

/** VW-01. */
export async function listingSlots(db: Db, listingId: string, from: string, to: string) {
  const ownerId = await activeListingOwner(db, listingId);
  return ownerFreeSlots(db, ownerId, from, to);
}

/** VW-02: book a free slot. The owner is notified by the viewings_notify trigger. */
export async function createViewing(caller: Caller, input: CreateViewing): Promise<Viewing> {
  const ownerId = await activeListingOwner(caller.db, input.listingId);
  if (ownerId === caller.userId) throw new ApiError(403, "FORBIDDEN", "cannot book own listing");
  if (input.inquiryId) {
    const thread = must(
      await caller.db
        .from("inquiries")
        .select("id")
        .eq("id", input.inquiryId)
        .eq("tenant_id", caller.userId)
        .eq("listing_id", input.listingId)
        .maybeSingle(),
    );
    if (!thread) {
      throw new ApiError(422, "VALIDATION_FAILED", "unknown inquiryId", [
        { field: "inquiryId", message: "not your inquiry for this listing" },
      ]);
    }
  }
  if (!(await isFreeSlot(caller.db, ownerId, input.start))) {
    throw new ApiError(409, "SLOT_TAKEN", "slot is no longer free");
  }
  const row = must(
    await caller.db
      .from("viewings")
      // owner_id and end_at are set by the viewings_guard trigger (owner + slot length).
      .insert({
        listing_id: input.listingId,
        tenant_id: caller.userId,
        start_at: new Date(input.start).toISOString(),
        note: input.note || null,
        inquiry_id: input.inquiryId ?? null,
      } as TablesInsert<"viewings">)
      .select("id")
      .single(),
    { uniqueViolation: "SLOT_TAKEN" },
  );
  return viewingById(caller.db, row.id);
}

/** VW-03: upcoming = requested/confirmed and not over yet (soonest first); past = the rest. */
export async function myViewings(
  caller: Caller,
  when: "upcoming" | "past",
  page: number,
  pageSize: number,
): Promise<Paginated<Viewing>> {
  const now = new Date().toISOString();
  const from = (page - 1) * pageSize;
  let q = caller.db
    .from("viewing_rows")
    .select("*", { count: "exact" })
    .eq("tenant_id", caller.userId);
  q =
    when === "upcoming"
      ? q.in("status", ["requested", "confirmed"]).gt("end_at", now).order("start_at")
      : q
          .or(`status.in.(cancelled,completed,no_show),end_at.lte.${now}`)
          .order("start_at", { ascending: false });
  const res = await q.range(from, from + pageSize - 1);
  return { data: must(res).map(toViewing), page, pageSize, total: res.count ?? 0 };
}

/** VW-04: the owner's viewings across all listings, by start time, between two WIB dates. */
export async function ownerCalendar(caller: Caller, from: string, to: string) {
  const rows = must(
    await caller.db
      .from("viewing_rows")
      .select("*")
      .eq("owner_id", caller.userId)
      .gte("start_at", new Date(`${from}T00:00:00+07:00`).toISOString())
      .lt("start_at", new Date(`${addDays(to, 1)}T00:00:00+07:00`).toISOString())
      .order("start_at"),
  );
  return { data: rows.map(toViewing) };
}

/** Participant's viewing (raw row), else 404. */
async function ownViewing(caller: Caller, id: string) {
  const v = must(await caller.db.from("viewings").select("*").eq("id", id).maybeSingle());
  if (!v || (v.tenant_id !== caller.userId && v.owner_id !== caller.userId)) {
    throw new ApiError(404, "NOT_FOUND");
  }
  return v;
}

/** Applies an update; the viewings_guard trigger enforces the state machine (§3.7). */
async function patch(
  caller: Caller,
  id: string,
  values: TablesUpdate<"viewings">,
  unique?: string,
) {
  must(
    await caller.db.from("viewings").update(values).eq("id", id).select("id").single(),
    unique ? { uniqueViolation: unique } : undefined,
  );
  return viewingById(caller.db, id);
}

/** VW-05: owner confirms a requested viewing (tenant notified, FR-VIEW-07). */
export async function confirmViewing(caller: Caller, id: string) {
  const v = await ownViewing(caller, id);
  if (v.owner_id !== caller.userId) throw new ApiError(403, "FORBIDDEN");
  if (v.status !== "requested") throw new ApiError(409, "INVALID_STATE", `viewing is ${v.status}`);
  return patch(caller, id, { status: "confirmed" });
}

/** VW-06: either participant cancels a requested/confirmed viewing. */
export async function cancelViewing(caller: Caller, id: string, reason?: string) {
  const v = await ownViewing(caller, id);
  if (v.status !== "requested" && v.status !== "confirmed") {
    throw new ApiError(409, "INVALID_STATE", `viewing is ${v.status}`);
  }
  return patch(caller, id, { status: "cancelled", cancel_reason: reason ?? null });
}

/** VW-07: propose a new free slot; the other side answers with VW-08. */
export async function proposeReschedule(caller: Caller, id: string, start: string) {
  const v = await ownViewing(caller, id);
  if (v.status !== "requested" && v.status !== "confirmed") {
    throw new ApiError(409, "INVALID_STATE", `viewing is ${v.status}`);
  }
  if (Date.parse(start) === Date.parse(v.start_at)) {
    throw new ApiError(422, "VALIDATION_FAILED", "same as the current time", [
      { field: "start", message: "same as the current time" },
    ]);
  }
  if (!(await isFreeSlot(caller.db, v.owner_id, start, { start: v.start_at, end: v.end_at }))) {
    throw new ApiError(409, "SLOT_TAKEN", "slot is not free");
  }
  const proposedBy = caller.userId === v.owner_id ? "owner" : "tenant";
  return patch(caller, id, {
    pending_reschedule: { proposedBy, start: new Date(start).toISOString() },
  });
}

/** VW-08: only the other participant may accept or decline. */
export async function answerReschedule(caller: Caller, id: string, accept: boolean) {
  const v = await ownViewing(caller, id);
  const pending = v.pending_reschedule as { proposedBy: "tenant" | "owner"; start: string } | null;
  if (!pending || (v.status !== "requested" && v.status !== "confirmed")) {
    throw new ApiError(409, "INVALID_STATE", "no pending reschedule proposal");
  }
  const mySide = caller.userId === v.owner_id ? "owner" : "tenant";
  if (pending.proposedBy === mySide) {
    throw new ApiError(403, "FORBIDDEN", "only the other participant can answer");
  }
  if (!accept) return patch(caller, id, { pending_reschedule: null });
  if (
    !(await isFreeSlot(caller.db, v.owner_id, pending.start, { start: v.start_at, end: v.end_at }))
  ) {
    throw new ApiError(409, "SLOT_TAKEN", "the proposed slot is no longer free");
  }
  return patch(caller, id, { start_at: pending.start, pending_reschedule: null }, "SLOT_TAKEN");
}

/** VW-09: owner marks an auto-completed viewing as no_show within 3 days (pending review removed). */
export async function markNoShow(caller: Caller, id: string) {
  const v = await ownViewing(caller, id);
  if (v.owner_id !== caller.userId) throw new ApiError(403, "FORBIDDEN");
  if (v.status !== "completed" || v.stay_confirmed) {
    throw new ApiError(409, "INVALID_STATE", "only a completed viewing without a confirmed stay");
  }
  if (Date.now() > Date.parse(v.end_at) + 3 * 24 * 60 * 60 * 1000) {
    throw new ApiError(409, "INVALID_STATE", "more than 3 days after the viewing");
  }
  return patch(caller, id, { status: "no_show" });
}

/** VW-10: owner confirms the stay (month precision); publishes pending reviews (FR-REV-02). */
export async function confirmStay(
  caller: Caller,
  id: string,
  stayStart: string,
  stayEnd: string | null,
) {
  const v = await ownViewing(caller, id);
  if (v.owner_id !== caller.userId) throw new ApiError(403, "FORBIDDEN");
  if (v.status !== "completed" || v.stay_confirmed) {
    throw new ApiError(409, "INVALID_STATE", "only a completed viewing, once");
  }
  return patch(caller, id, {
    stay_confirmed: true,
    stay_from: `${stayStart}-01`,
    stay_to: stayEnd ? `${stayEnd}-01` : null,
  });
}

/**
 * Resolves `?from=&to=` (WIB dates, inclusive). Defaults: today and `defaultDays` long.
 * More than `maxDays` → 422.
 */
export function resolveRange(
  q: { from?: string; to?: string },
  defaultDays: number,
  maxDays: number,
): { from: string; to: string } {
  const from = q.from ?? wibDate(new Date());
  const to = q.to ?? addDays(from, defaultDays - 1);
  if (to < from || daysInclusive(from, to) > maxDays) {
    throw new ApiError(422, "VALIDATION_FAILED", `range must be 1 to ${maxDays} days`, [
      { field: "to", message: `range must be 1 to ${maxDays} days` },
    ]);
  }
  return { from, to };
}
