import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { markThreadRead } from "@/lib/server/services/inquiries";

/** INQ-05 — mark the thread read for the caller. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/inquiries/[id]/read">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "tenant", "owner");
    await markThreadRead(caller, id);
    return new Response(null, { status: 204 });
  },
);
