import { cancelViewingSchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { cancelViewing } from "@/lib/server/services/viewings";

/** VW-06 — either participant cancels, with an optional reason. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/viewings/[id]/cancel">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "tenant", "owner");
    const text = await req.text();
    const { reason } = cancelViewingSchema.parse(text ? JSON.parse(text) : {});
    return Response.json(await cancelViewing(caller, id, reason));
  },
);
