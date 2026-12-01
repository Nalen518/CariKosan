import { aiLogsQuerySchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { aiLogs } from "@/lib/server/services/admin";

/** ADM-08 — filter AI query logs (newest first). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  const res = Response.json(await aiLogs(adminDb(), aiLogsQuerySchema.parse(queryOf(req))));
  res.headers.set("Cache-Control", "no-store");
  return res;
});
