import { paginationQuery } from "@/lib/contracts/common";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { listOwnListings } from "@/lib/server/services/owner-listings";

/** OWN-01 — own listings, any status. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await listOwnListings(caller, page, pageSize));
});
