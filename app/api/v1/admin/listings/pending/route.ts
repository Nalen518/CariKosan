import { paginationQuery } from "@/lib/contracts/common";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { pendingListings } from "@/lib/server/services/admin";

/** ADM-01 — listing moderation queue (oldest first). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await pendingListings(adminDb(), page, pageSize));
});
