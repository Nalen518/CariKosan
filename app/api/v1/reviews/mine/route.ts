import { paginationQuery } from "@/lib/contracts/common";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { myReviews } from "@/lib/server/services/reviews";

/** REV-03 — my reviews, including pending_stay. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await myReviews(caller, page, pageSize));
});
