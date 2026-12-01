import { campusQuerySchema, listingInputSchema } from "@/lib/contracts/listings";
import { requestClient, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf, uuidParam } from "@/lib/server/params";
import { listingDetail } from "@/lib/server/services/listings";
import { updateListing } from "@/lib/server/services/owner-listings";

/** LST-04 — full detail with all-in price; 404 unless active. */
export const GET = withApi(async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]">) => {
  const id = uuidParam((await ctx.params).id);
  const { campusId } = campusQuerySchema.parse(queryOf(req));
  const { db } = await requestClient(req);
  return Response.json(await listingDetail(db, id, campusId));
});

/** OWN-04 — edit details, price, facilities, rules (content edits re-moderate an active listing). */
export const PATCH = withApi(async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]">) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const input = listingInputSchema.parse(await req.json());
  return Response.json(await updateListing(caller, id, input));
});
