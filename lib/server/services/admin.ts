import "server-only";
import {
  wibDayRange,
  type AdminListing,
  type AdminReport,
  type AdminUser,
  type AiLogAction,
  type AiLogItem,
  type AuditEntry,
  type Moderation,
  type ReportResolution,
  type UserStatusAction,
} from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { campusDistances } from "@/lib/server/services/listings";
import { photoUrl, toOwnerListing, type ListingRow } from "@/lib/server/services/listing-mapper";
import type { Database } from "@/lib/supabase/database.types";

// Admin endpoints (API_Contract.md §3.13). All reads and writes use the service role after the
// admin role check in the Route Handler (§1.2). Decisions run as one SQL transaction each
// (status + audit + notification); see migration 20261129001100_admin_jobs.sql.

type AccountStatus = Database["public"]["Enums"]["account_status"];

const range = (page: number, pageSize: number) => {
  const from = (page - 1) * pageSize;
  return [from, from + pageSize - 1] as const;
};

/** Escapes LIKE wildcards in user text. */
const likeText = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

async function names(admin: Db, ids: string[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const rows = must(await admin.from("profile_cards").select("id, display_name").in("id", unique));
  return new Map(rows.map((r) => [r.id!, r.display_name]));
}

/**
 * Keeps Supabase Auth in line with the profile status (ADM-11): `suspend` bans the login,
 * anything else lifts the ban. requireAuth() also refuses suspended profiles, so access is cut
 * even if this call fails; re-running the admin action retries it.
 */
async function syncAuthBan(admin: Db, userId: string, status: AccountStatus): Promise<void> {
  const { error } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: status === "suspended" ? "876000h" : "none",
  });
  if (error) {
    console.error("auth ban sync failed", { userId, status, message: error.message });
    throw new ApiError(500, "INTERNAL_ERROR", "account status saved; login ban not applied, retry");
  }
}

// ---------------------------------------------------------------------------
// ADM-01 / ADM-02
// ---------------------------------------------------------------------------

async function toAdminListing(admin: Db, row: ListingRow): Promise<AdminListing> {
  const [photos, distances] = await Promise.all([
    admin
      .from("listing_photos")
      .select("id, storage_path, sort_order, approved")
      .eq("listing_id", row.id!)
      .order("sort_order")
      .order("created_at"),
    campusDistances(admin, row.id!),
  ]);
  const all = must(photos);
  const listing = toOwnerListing(row, all, distances.slice(0, 5));
  // The admin reviews unapproved photos too, so the cover is the first photo in order.
  if (!listing.coverPhotoUrl && all[0]) listing.coverPhotoUrl = photoUrl(all[0].storage_path);
  return {
    ...listing,
    owner: {
      id: row.owner_id!,
      displayName: row.owner_display_name,
      verified: row.owner_verified ?? false,
    },
  };
}

/** ADM-01: moderation queue, oldest submission first (FR-MOD-05); `total` = queue count. */
export async function pendingListings(
  admin: Db,
  page: number,
  pageSize: number,
): Promise<Paginated<AdminListing>> {
  const [a, b] = range(page, pageSize);
  const res = await admin
    .from("listing_rows")
    .select("*", { count: "exact" })
    .eq("status", "pending_review")
    .order("submitted_at", { ascending: true })
    .order("id")
    .range(a, b);
  const rows = must(res);
  return {
    data: await Promise.all(rows.map((r) => toAdminListing(admin, r))),
    page,
    pageSize,
    total: res.count ?? 0,
  };
}

/** ADM-02: approve (→ active, photos approved) or reject with a note; owner is notified. */
export async function moderateListing(
  caller: Caller,
  admin: Db,
  id: string,
  input: Moderation,
): Promise<AdminListing> {
  must(
    await admin.rpc("moderate_listing", {
      p_id: id,
      p_admin: caller.userId,
      p_decision: input.decision,
      p_note: input.note ?? "",
    }),
  );
  const row = must(await admin.from("listing_rows").select("*").eq("id", id).single());
  return toAdminListing(admin, row);
}

// ---------------------------------------------------------------------------
// ADM-06 / ADM-07
// ---------------------------------------------------------------------------

type ReportRow = Database["public"]["Tables"]["reports"]["Row"];

async function toAdminReports(admin: Db, rows: ReportRow[]): Promise<AdminReport[]> {
  const listingIds = rows.filter((r) => r.target_type === "listing").map((r) => r.target_id);
  const [listings, people] = await Promise.all([
    listingIds.length
      ? admin.from("listings").select("id, title, kos_name").in("id", listingIds)
      : Promise.resolve({ data: [], error: null }),
    names(admin, [
      ...rows.map((r) => r.reporter_id),
      ...rows.filter((r) => r.target_type === "owner").map((r) => r.target_id),
    ]),
  ]);
  const listingNames = new Map(must(listings).map((l) => [l.id, l.title ?? l.kos_name]));
  return rows.map((r) => ({
    id: r.id,
    reporter: { id: r.reporter_id, displayName: people.get(r.reporter_id) ?? null },
    targetType: r.target_type,
    targetId: r.target_id,
    targetName:
      (r.target_type === "listing" ? listingNames.get(r.target_id) : people.get(r.target_id)) ??
      null,
    reason: r.reason,
    details: r.details,
    status: r.status,
    outcome: r.outcome,
    resolutionNote: r.resolution_note,
    listingAction: r.listing_action as AdminReport["listingAction"],
    ownerAction: r.owner_action as AdminReport["ownerAction"],
    resolvedBy: r.resolved_by,
    resolvedAt: r.resolved_at,
    createdAt: r.created_at,
  }));
}

/** ADM-06: reports by status, oldest first (FR-MOD-05). */
export async function adminReports(
  admin: Db,
  status: "open" | "resolved",
  page: number,
  pageSize: number,
): Promise<Paginated<AdminReport>> {
  const [a, b] = range(page, pageSize);
  const res = await admin
    .from("reports")
    .select("*", { count: "exact" })
    .eq("status", status)
    .order("created_at", { ascending: true })
    .order("id")
    .range(a, b);
  return {
    data: await toAdminReports(admin, must(res)),
    page,
    pageSize,
    total: res.count ?? 0,
  };
}

/** ADM-07: resolve, optional action on the listing / owner; reporter gets report_resolved. */
export async function resolveReport(
  caller: Caller,
  admin: Db,
  id: string,
  input: ReportResolution,
): Promise<AdminReport> {
  const res = must(
    await admin.rpc("resolve_report", {
      p_id: id,
      p_admin: caller.userId,
      p_outcome: input.outcome,
      p_note: input.note,
      // null stays null in the stored resolution (§3.13 allows null); the SQL treats it as "none".
      p_listing_action: input.listingAction ?? (null as unknown as string),
      p_owner_action: input.ownerAction ?? (null as unknown as string),
    }),
  )[0];
  if (res?.owner_id && res.owner_status) await syncAuthBan(admin, res.owner_id, res.owner_status);
  const row = must(await admin.from("reports").select("*").eq("id", id).single());
  return (await toAdminReports(admin, [row]))[0]!;
}

// ---------------------------------------------------------------------------
// ADM-08 / ADM-09
// ---------------------------------------------------------------------------

type AiLogRow = Database["public"]["Tables"]["ai_query_logs"]["Row"];

const toAiLog = (r: AiLogRow): AiLogItem => ({
  id: r.id,
  createdAt: r.created_at,
  userId: r.user_id,
  anonSessionId: r.anon_session_id,
  endpoint: r.endpoint,
  queryText: r.query_text,
  responseText: r.response_text,
  responseType: r.response_type,
  parsedFilters: r.parsed_filters,
  resultIds: r.result_ids,
  classification: r.classification,
  flagReasons: r.flag_reasons,
  model: r.model,
  latencyMs: r.latency_ms,
  reviewedAt: r.reviewed_at,
  action: r.action,
});

/** ADM-08: filter AI logs, newest first (FR-AILOG-02). */
export async function aiLogs(
  admin: Db,
  q: {
    page: number;
    pageSize: number;
    from?: string;
    to?: string;
    classification?: AiLogItem["classification"];
    reviewed?: boolean;
    userId?: string;
    q?: string;
  },
): Promise<Paginated<AiLogItem>> {
  const [a, b] = range(q.page, q.pageSize);
  const days = wibDayRange(q.from, q.to);
  let query = admin.from("ai_query_logs").select("*", { count: "exact" });
  if (days.gte) query = query.gte("created_at", days.gte);
  if (days.lt) query = query.lt("created_at", days.lt);
  if (q.classification) query = query.eq("classification", q.classification);
  if (q.reviewed === true) query = query.not("reviewed_at", "is", null);
  if (q.reviewed === false) query = query.is("reviewed_at", null);
  if (q.userId) query = query.eq("user_id", q.userId);
  if (q.q) query = query.ilike("query_text", likeText(q.q));
  const res = await query.order("created_at", { ascending: false }).order("id").range(a, b);
  return {
    data: must(res).map(toAiLog),
    page: q.page,
    pageSize: q.pageSize,
    total: res.count ?? 0,
  };
}

/** ADM-09: review + dismiss / warn / restrict / escalate (FR-AILOG-03). */
export async function reviewAiLog(
  caller: Caller,
  admin: Db,
  id: string,
  input: AiLogAction,
): Promise<AiLogItem> {
  const res = must(
    await admin.rpc("review_ai_log", {
      p_id: id,
      p_admin: caller.userId,
      p_action: input.action,
      p_note: input.note,
    }),
  )[0];
  if (res?.user_id && res.user_status) await syncAuthBan(admin, res.user_id, res.user_status);
  return toAiLog(must(await admin.from("ai_query_logs").select("*").eq("id", id).single()));
}

// ---------------------------------------------------------------------------
// ADM-10 / ADM-11
// ---------------------------------------------------------------------------

type AdminUserRow = Database["public"]["Functions"]["admin_users"]["Returns"][number];

const toAdminUser = (r: AdminUserRow): AdminUser => ({
  id: r.id,
  displayName: r.display_name,
  email: r.email,
  role: r.role,
  roleChosen: r.role_chosen,
  status: r.status,
  verified: r.verified,
  createdAt: r.created_at,
});

/** ADM-10: users by role / status / name or e-mail, newest first. */
export async function adminUsers(
  admin: Db,
  q: {
    page: number;
    pageSize: number;
    role?: AdminUser["role"];
    status?: AdminUser["status"];
    q?: string;
  },
): Promise<Paginated<AdminUser>> {
  const rows = must(
    await admin.rpc("admin_users", {
      p_role: q.role,
      p_status: q.status,
      p_q: q.q,
      p_limit: q.pageSize,
      p_offset: (q.page - 1) * q.pageSize,
    }),
  );
  return {
    data: rows.map(toAdminUser),
    page: q.page,
    pageSize: q.pageSize,
    // A page past the end has no rows to carry the window count.
    total: rows[0]?.total ?? (q.page === 1 ? 0 : await countUsers(admin, q)),
  };
}

async function countUsers(
  admin: Db,
  q: { role?: AdminUser["role"]; status?: AdminUser["status"]; q?: string },
): Promise<number> {
  const first = must(
    await admin.rpc("admin_users", { p_role: q.role, p_status: q.status, p_q: q.q, p_limit: 1 }),
  );
  return first[0]?.total ?? 0;
}

/** ADM-11: warn / restrict / suspend / restore with a reason; admins cannot change admins. */
export async function setUserStatus(
  caller: Caller,
  admin: Db,
  id: string,
  input: UserStatusAction,
): Promise<AdminUser> {
  const status = must(
    await admin.rpc("admin_set_user_status", {
      p_user: id,
      p_admin: caller.userId,
      p_action: input.action,
      p_reason: input.reason,
    }),
  );
  await syncAuthBan(admin, id, status);
  const { data, error } = await admin.auth.admin.getUserById(id);
  const p = must(
    await admin
      .from("profiles")
      .select("id, display_name, role, role_chosen, status, verified, created_at")
      .eq("id", id)
      .single(),
  );
  return toAdminUser({
    ...p,
    email: error ? null : (data.user?.email ?? null),
    total: 1,
  } as AdminUserRow);
}

// ---------------------------------------------------------------------------
// ADM-12
// ---------------------------------------------------------------------------

/** ADM-12: append-only audit trail, newest first. */
export async function auditLog(
  admin: Db,
  q: {
    page: number;
    pageSize: number;
    actorId?: string;
    targetType?: string;
    from?: string;
    to?: string;
  },
): Promise<Paginated<AuditEntry>> {
  const [a, b] = range(q.page, q.pageSize);
  const days = wibDayRange(q.from, q.to);
  let query = admin.from("audit_log").select("*", { count: "exact" });
  if (q.actorId) query = query.eq("actor_id", q.actorId);
  if (q.targetType) query = query.eq("target_type", q.targetType);
  if (days.gte) query = query.gte("at", days.gte);
  if (days.lt) query = query.lt("at", days.lt);
  const res = await query.order("at", { ascending: false }).order("id").range(a, b);
  return {
    data: must(res).map((r) => ({
      id: r.id,
      at: r.at,
      actorId: r.actor_id,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      meta: r.meta,
    })),
    page: q.page,
    pageSize: q.pageSize,
    total: res.count ?? 0,
  };
}
