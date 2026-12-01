import { outcomeSchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { markNoShow } from "@/lib/server/services/viewings";

/** VW-09 — owner changes an auto-completed viewing to no_show (within 3 days). */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/viewings/[id]/outcome">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    outcomeSchema.parse(await req.json());
    return Response.json(await markNoShow(caller, id));
  },
);
