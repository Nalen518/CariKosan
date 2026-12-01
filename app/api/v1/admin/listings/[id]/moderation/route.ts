import { moderationSchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { moderateListing } from "@/lib/server/services/admin";

/** ADM-02 — approve / reject (note required) a pending listing; the owner is notified. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/listings/[id]/moderation">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const input = moderationSchema.parse(await req.json());
    return Response.json(await moderateListing(caller, adminDb(), id, input));
  },
);
