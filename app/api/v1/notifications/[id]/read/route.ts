import { requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { markNotificationRead } from "@/lib/server/services/notifications";

/** NTF-02 — mark one read. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/notifications/[id]/read">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    await markNotificationRead(caller, id);
    return new Response(null, { status: 204 });
  },
);
