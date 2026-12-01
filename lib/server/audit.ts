import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";

export type AuditEntry = {
  actorId: string | null;
  action: string; // e.g. "listing.approved", "verification.viewed"
  targetType: string;
  targetId: string;
  reason?: string | null;
  meta?: Json;
};

/** Appends to the audit trail (FR-MOD-04). Needs the service-role client. */
export async function writeAudit(admin: Db, e: AuditEntry): Promise<void> {
  must(
    await admin.from("audit_log").insert({
      actor_id: e.actorId,
      action: e.action,
      target_type: e.targetType,
      target_id: e.targetId,
      reason: e.reason ?? null,
      meta: e.meta ?? {},
    }),
  );
}
