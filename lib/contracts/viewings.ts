import { z } from "zod";
import { paginationQuery } from "@/lib/contracts/common";

// VW-01…10 (API_Contract.md §3.7). Slots are always Asia/Jakarta (§1.5).

/** Max VW-01 range, in days (inclusive of both ends). */
export const MAX_SLOT_RANGE_DAYS = 14;
/** BR-05: a slot must start at least this long from now. */
export const MIN_LEAD_MINUTES = 120;

const isoWithOffset = z.iso.datetime({ offset: true });
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "use YYYY-MM");

/** Inclusive date range in WIB. Defaults are filled in by the handler (today, +N days). */
export const dateRangeQuerySchema = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: "from must be <= to",
    path: ["to"],
  });

export const myViewingsQuerySchema = paginationQuery.extend({
  when: z.enum(["upcoming", "past"]).default("upcoming"),
});

export const createViewingSchema = z
  .object({
    listingId: z.uuid(),
    start: isoWithOffset,
    note: z.string().trim().max(500).optional(),
    inquiryId: z.uuid().optional(),
  })
  .strict();
export type CreateViewing = z.infer<typeof createViewingSchema>;

export const cancelViewingSchema = z
  .object({ reason: z.string().trim().min(1).max(500).optional() })
  .strict();
export const proposeRescheduleSchema = z.object({ start: isoWithOffset }).strict();
export const answerRescheduleSchema = z.object({ accept: z.boolean() }).strict();
export const outcomeSchema = z.object({ outcome: z.literal("no_show") }).strict();
export const staySchema = z
  .object({ stayStart: month, stayEnd: month.nullable() })
  .strict()
  .refine((s) => s.stayEnd === null || s.stayEnd >= s.stayStart, {
    message: "stayEnd must not be before stayStart",
    path: ["stayEnd"],
  });

export type ViewingStatus = "requested" | "confirmed" | "cancelled" | "completed" | "no_show";

export type Slot = { start: string; end: string };

export type Viewing = {
  id: string;
  listing: {
    id: string;
    title: string;
    kosName: string;
    area: string | null;
    coverPhotoUrl: string | null;
  };
  tenant: { id: string; displayName: string };
  start: string;
  end: string;
  status: ViewingStatus;
  stayConfirmed: boolean;
  stay: { from: string; to: string | null } | null;
  pendingReschedule: { proposedBy: "tenant" | "owner"; start: string } | null;
  inquiryId: string | null;
  note: string | null;
  createdAt: string;
};
