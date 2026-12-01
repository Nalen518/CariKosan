import { userStatusSchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { setUserStatus } from "@/lib/server/services/admin";

/** ADM-11 — warn / restrict / suspend / restore (reason required; never another admin). */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/users/[id]/status">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const input = userStatusSchema.parse(await req.json());
    return Response.json(await setUserStatus(caller, adminDb(), id, input));
  },
);
