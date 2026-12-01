import { paginationQuery } from "@/lib/contracts/common";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { listFavorites } from "@/lib/server/services/favorites";

/** FAV-01 — saved listings (paginated ListingCard[]). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await listFavorites(caller, page, pageSize));
});
