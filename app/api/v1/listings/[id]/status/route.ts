import { listingStatusInputSchema } from "@/lib/contracts/listings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { setListingStatus } from "@/lib/server/services/owner-listings";

/** OWN-06 — active ↔ inactive. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/status">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    const { status } = listingStatusInputSchema.parse(await req.json());
    return Response.json(await setListingStatus(caller, id, status));
  },
);
