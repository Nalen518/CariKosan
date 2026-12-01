import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { submitListing } from "@/lib/server/services/owner-listings";

/** OWN-05 — send to moderation (draft/rejected → pending_review). */
export const POST = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/submit">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    return Response.json(await submitListing(caller, id));
  },
);
