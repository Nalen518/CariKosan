import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import type { CreateReport, MyReport } from "@/lib/contracts/reports";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { RATE_LIMITS, rateLimit } from "@/lib/server/rate-limit";

/** The reported listing (published at some point, i.e. not a draft) or owner must exist. */
async function targetExists(admin: Db, r: CreateReport): Promise<boolean> {
  if (r.targetType === "listing") {
    const l = must(
      await admin
        .from("listings")
        .select("id")
        .eq("id", r.targetId)
        .neq("status", "draft")
        .maybeSingle(),
    );
    return Boolean(l);
  }
  const p = must(
    await admin
      .from("profiles")
      .select("id")
      .eq("id", r.targetId)
      .eq("role", "owner")
      .is("deleted_at", null)
      .maybeSingle(),
  );
  return Boolean(p);
}

/** RPT-01: opens a report; it shows up in ADM-06 immediately (FR-RPT-02). */
export async function createReport(
  caller: Caller,
  admin: Db,
  input: CreateReport,
): Promise<{ id: string; status: "open" }> {
  if (!(await targetExists(admin, input))) throw new ApiError(404, "NOT_FOUND");
  if (input.targetType === "owner" && input.targetId === caller.userId) {
    throw new ApiError(422, "VALIDATION_FAILED", "cannot report yourself");
  }
  await rateLimit(admin, `reports:${caller.userId}`, RATE_LIMITS.reports);
  // Service role: clients have no INSERT grant on reports (security audit, issue #5), so the rate
  // limit cannot be skipped. The route has checked tenant + can-write; status stays the default
  // 'open' because only these columns are written.
  const row = must(
    await admin
      .from("reports")
      .insert({
        reporter_id: caller.userId,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
        details: input.details || null,
      })
      .select("id")
      .single(),
  );
  return { id: row.id, status: "open" };
}

/** RPT-02: own reports with their outcome, newest first. */
export async function myReports(
  caller: Caller,
  admin: Db,
  page: number,
  pageSize: number,
): Promise<Paginated<MyReport>> {
  const from = (page - 1) * pageSize;
  const res = await caller.db
    .from("reports")
    .select(
      "id, target_type, target_id, reason, details, status, outcome, resolution_note, resolved_at, created_at",
      { count: "exact" },
    )
    .eq("reporter_id", caller.userId)
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  const rows = must(res);

  // Names only (no contact data); inactive listings are not readable by the tenant, so use admin.
  const listingIds = rows.filter((r) => r.target_type === "listing").map((r) => r.target_id);
  const ownerIds = rows.filter((r) => r.target_type === "owner").map((r) => r.target_id);
  const [listings, owners] = await Promise.all([
    listingIds.length
      ? admin.from("listings").select("id, title").in("id", listingIds)
      : Promise.resolve({ data: [], error: null }),
    ownerIds.length
      ? admin.from("profile_cards").select("id, display_name").in("id", ownerIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const names = new Map<string, string | null>([
    ...must(listings).map((l) => [l.id, l.title] as [string, string | null]),
    ...must(owners).map((o) => [o.id!, o.display_name] as [string, string | null]),
  ]);

  return {
    data: rows.map((r) => ({
      id: r.id,
      targetType: r.target_type,
      targetId: r.target_id,
      targetName: names.get(r.target_id) ?? null,
      reason: r.reason,
      details: r.details,
      status: r.status,
      outcome: r.outcome,
      resolutionNote: r.resolution_note,
      resolvedAt: r.resolved_at,
      createdAt: r.created_at,
    })),
    page,
    pageSize,
    total: res.count ?? 0,
  };
}
