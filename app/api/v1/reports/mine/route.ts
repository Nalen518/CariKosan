import { paginationQuery } from "@/lib/contracts/common";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { myReports } from "@/lib/server/services/reports";

/** RPT-02 — my reports and their outcome. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await myReports(caller, adminDb(), page, pageSize));
});
