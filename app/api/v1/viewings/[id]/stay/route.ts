import { staySchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { confirmStay } from "@/lib/server/services/viewings";

/** VW-10 — owner confirms the tenant stayed; publishes pending reviews (FR-REV-02). */
export const POST = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/viewings/[id]/stay">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    const { stayStart, stayEnd } = staySchema.parse(await req.json());
    return Response.json(await confirmStay(caller, id, stayStart, stayEnd));
  },
);
