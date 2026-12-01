import { z } from "zod";
import { paginationQuery } from "@/lib/contracts/common";
import type { OwnerListing } from "@/lib/contracts/listings";
import { REPORT_REASONS } from "@/lib/contracts/reports";

// ADM-01/02 and ADM-06…12 (API_Contract.md §3.13). ADM-03…05 live in contracts/verification.ts.

const date = z.iso.date(); // YYYY-MM-DD, read as a day in Asia/Jakarta (§1.5)
const boolParam = z.enum(["true", "false"]).transform((v) => v === "true");

// --- ADM-01 / ADM-02: listing moderation -------------------------------------

/** ADM-01 item: the full listing as the owner sees it (all photos), plus the owner card. */
export type AdminListing = OwnerListing & {
  owner: { id: string; displayName: string | null; verified: boolean };
};

export const moderationSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((m) => m.decision !== "reject" || Boolean(m.note), {
    message: "required when reject",
    path: ["note"],
  });
export type Moderation = z.infer<typeof moderationSchema>;

// --- ADM-06 / ADM-07: reports --------------------------------------------------

export const adminReportsQuerySchema = paginationQuery.extend({
  status: z.enum(["open", "resolved"]).default("open"),
});

export type AdminReport = {
  id: string;
  reporter: { id: string; displayName: string | null };
  targetType: "listing" | "owner";
  targetId: string;
  targetName: string | null;
  reason: (typeof REPORT_REASONS)[number];
  details: string | null;
  status: "open" | "resolved";
  outcome: "action_taken" | "no_violation" | "duplicate" | null;
  resolutionNote: string | null;
  listingAction: "none" | "deactivate" | null;
  ownerAction: "none" | "warn" | "restrict" | "suspend" | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
};

export const reportResolutionSchema = z
  .object({
    outcome: z.enum(["action_taken", "no_violation", "duplicate"]),
    note: z.string().trim().min(1, "required").max(1000),
    listingAction: z.enum(["none", "deactivate"]).nullable().optional(),
    ownerAction: z.enum(["none", "warn", "restrict", "suspend"]).nullable().optional(),
  })
  .strict();
export type ReportResolution = z.infer<typeof reportResolutionSchema>;

// --- ADM-08 / ADM-09: AI query logs ----------------------------------------------

export const AI_CLASSIFICATIONS = ["normal", "flagged", "error", "out_of_scope"] as const;
export const AI_LOG_ACTIONS = ["dismiss", "warn", "restrict", "escalate"] as const;

export const aiLogsQuerySchema = paginationQuery
  .extend({
    from: date.optional(),
    to: date.optional(),
    classification: z.enum(AI_CLASSIFICATIONS).optional(),
    reviewed: boolParam.optional(),
    userId: z.uuid().optional(),
    q: z.string().trim().max(200).optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to, {
    message: "from must be ≤ to",
    path: ["to"],
  });

export type AiLogItem = {
  id: string;
  createdAt: string;
  userId: string | null;
  anonSessionId: string | null;
  endpoint: "search" | "compare";
  queryText: string;
  responseText: string | null;
  responseType: string | null;
  parsedFilters: unknown;
  resultIds: string[];
  classification: (typeof AI_CLASSIFICATIONS)[number];
  flagReasons: string[];
  model: string | null;
  latencyMs: number | null;
  reviewedAt: string | null;
  action: (typeof AI_LOG_ACTIONS)[number] | null;
};

export const aiLogActionSchema = z
  .object({
    action: z.enum(AI_LOG_ACTIONS),
    note: z.string().trim().min(1, "required").max(1000),
  })
  .strict();
export type AiLogAction = z.infer<typeof aiLogActionSchema>;

// --- ADM-10 / ADM-11: users --------------------------------------------------------

export const adminUsersQuerySchema = paginationQuery.extend({
  role: z.enum(["tenant", "owner", "admin"]).optional(),
  status: z.enum(["active", "warned", "restricted", "suspended"]).optional(),
  q: z.string().trim().max(200).optional(),
});

export type AdminUser = {
  id: string;
  displayName: string | null;
  email: string | null;
  role: "tenant" | "owner" | "admin";
  roleChosen: boolean;
  status: "active" | "warned" | "restricted" | "suspended";
  verified: boolean;
  createdAt: string;
};

export const userStatusSchema = z
  .object({
    action: z.enum(["warn", "restrict", "suspend", "restore"]),
    reason: z.string().trim().min(1, "required").max(1000),
  })
  .strict();
export type UserStatusAction = z.infer<typeof userStatusSchema>;

// --- ADM-12: audit log ---------------------------------------------------------------

export const auditQuerySchema = paginationQuery
  .extend({
    actorId: z.uuid().optional(),
    targetType: z.string().trim().min(1).max(50).optional(),
    from: date.optional(),
    to: date.optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to, {
    message: "from must be ≤ to",
    path: ["to"],
  });

export type AuditEntry = {
  id: string;
  at: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  meta: unknown;
};

/** Start of a WIB day and start of the day after, as ISO instants (inclusive `from`…`to`). */
export function wibDayRange(from?: string, to?: string): { gte?: string; lt?: string } {
  const startOf = (d: string) => new Date(`${d}T00:00:00+07:00`);
  return {
    gte: from ? startOf(from).toISOString() : undefined,
    lt: to ? new Date(startOf(to).getTime() + 24 * 60 * 60 * 1000).toISOString() : undefined,
  };
}
