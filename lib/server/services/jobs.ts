import "server-only";
import { MAX_SLOT_RANGE_DAYS } from "@/lib/contracts/viewings";
import type { Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { addDays, wibDate } from "@/lib/server/slots";
import { ownerFreeSlots } from "@/lib/server/services/viewings";

// Internal jobs (API_Contract.md §3.14). Every job is idempotent and safe to re-run (NFR-REL-04).

/** OI-11: abandoned uploads are swept after 24 h. */
const ORPHAN_MIN_AGE = "24 hours";
const BATCH = 1000;
const REMOVE_CHUNK = 100;
/** Stop after this many rounds per run; the next daily run continues. */
const MAX_ROUNDS = 20;

async function sweepBucket(admin: Db, bucket: "ktp" | "listing-photos"): Promise<number> {
  let deleted = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const names = must(
      await admin.rpc("orphan_storage_objects", {
        p_bucket: bucket,
        p_min_age: ORPHAN_MIN_AGE,
        p_limit: BATCH,
      }),
    );
    if (!names.length) break;
    const before = deleted;
    for (let i = 0; i < names.length; i += REMOVE_CHUNK) {
      const chunk = names.slice(i, i + REMOVE_CHUNK);
      const { data, error } = await admin.storage.from(bucket).remove(chunk);
      if (error) {
        console.error("storage sweep remove failed", { bucket, message: error.message });
        return deleted;
      }
      deleted += data?.length ?? 0;
    }
    // Nothing removed (e.g. already gone): stop instead of looping on the same names.
    if (deleted === before || names.length < BATCH) break;
  }
  return deleted;
}

/**
 * JOB-03 (FR-VER-05): deletes KTP objects older than 24 h that no pending submission points to
 * (abandoned uploads, or a decided one whose immediate delete failed), and listing photos that
 * were never registered via OWN-08.
 */
export async function storageSweep(
  admin: Db,
): Promise<{ ktpDeleted: number; photosDeleted: number }> {
  const ktpDeleted = await sweepBucket(admin, "ktp");
  const photosDeleted = await sweepBucket(admin, "listing-photos");
  return { ktpDeleted, photosDeleted };
}

/** JOB-01 (FR-VIEW-03): 24 h and 2 h reminders for confirmed viewings, both parties. */
export async function viewingReminders(admin: Db): Promise<{ reminded: number }> {
  return { reminded: must(await admin.rpc("job_viewing_reminders")) };
}

/** JOB-04 (FR-VIEW-06): confirmed viewings past their end → completed. */
export async function completeViewings(admin: Db): Promise<{ completed: number }> {
  return { completed: must(await admin.rpc("job_complete_viewings")) };
}

/** FR-VIEW-04: up to three alternative free slots are recommended. */
export const MAX_ALTERNATIVES = 3;
/** Requests handled per run; the next run (15 min later) picks up the rest. */
const UNCONFIRMED_BATCH = 200;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "3 Des 2026, 10.00 WIB" — same format as the SQL notifications (private.fmt_wib). */
export function formatWib(at: string | Date): string {
  const t = new Date(new Date(at).getTime() + 7 * 60 * 60 * 1000); // Asia/Jakarta, no DST
  const hh = String(t.getUTCHours()).padStart(2, "0");
  const mm = String(t.getUTCMinutes()).padStart(2, "0");
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}, ${hh}.${mm} WIB`;
}

/** The sentence listing alternative slots in the JOB-02 notification ("" when there are none). */
export function alternativesText(starts: string[]): string {
  if (!starts.length) return "";
  return `Jadwal kosong lain: ${starts.slice(0, MAX_ALTERNATIVES).map(formatWib).join("; ")}.`;
}

/**
 * JOB-02 (FR-VIEW-04): a request the owner has not confirmed within 24 h → the tenant gets an
 * in-app notification with up to three alternative free slots of the same owner (BR-05, next
 * 14 days). Each viewing is claimed and notified once (job_unconfirmed_alert).
 */
export async function unconfirmedViewings(admin: Db): Promise<{ alerted: number }> {
  const now = new Date();
  const due = must(
    await admin
      .from("viewings")
      .select("id, owner_id")
      .eq("status", "requested")
      .is("unconfirmed_alert_sent_at", null)
      .lte("created_at", new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString())
      .gt("start_at", now.toISOString())
      .order("created_at")
      .limit(UNCONFIRMED_BATCH),
  );
  const from = wibDate(now);
  const to = addDays(from, MAX_SLOT_RANGE_DAYS - 1);
  const slotsByOwner = new Map<string, string[]>();
  let alerted = 0;
  for (const v of due) {
    if (!slotsByOwner.has(v.owner_id)) {
      const { slots } = await ownerFreeSlots(admin, v.owner_id, from, to);
      slotsByOwner.set(
        v.owner_id,
        slots.map((s) => s.start),
      );
    }
    const sent = must(
      await admin.rpc("job_unconfirmed_alert", {
        p_viewing: v.id,
        p_alternatives: alternativesText(slotsByOwner.get(v.owner_id)!),
      }),
    );
    if (sent) alerted++;
  }
  return { alerted };
}
