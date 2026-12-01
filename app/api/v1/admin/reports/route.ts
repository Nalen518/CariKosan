import { adminReportsQuerySchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { adminReports } from "@/lib/server/services/admin";

/** ADM-06 — reported listings / owners (oldest first). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  const { status, page, pageSize } = adminReportsQuerySchema.parse(queryOf(req));
  return Response.json(await adminReports(adminDb(), status, page, pageSize));
});
