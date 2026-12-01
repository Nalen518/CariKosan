import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { confirmViewing } from "@/lib/server/services/viewings";

/** VW-05 — owner confirms a requested viewing. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/viewings/[id]/confirm">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    return Response.json(await confirmViewing(caller, id));
  },
);
