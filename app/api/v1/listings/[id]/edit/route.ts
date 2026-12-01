import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { getOwnListing } from "@/lib/server/services/owner-listings";

/** OWN-03 — full OwnerListing incl. non-active status. */
export const GET = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/edit">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    return Response.json(await getOwnListing(caller, id));
  },
);
