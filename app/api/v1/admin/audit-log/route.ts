import { auditQuerySchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { auditLog } from "@/lib/server/services/admin";

/** ADM-12 — audit trail (read-only, newest first). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  return Response.json(await auditLog(adminDb(), auditQuerySchema.parse(queryOf(req))));
});
