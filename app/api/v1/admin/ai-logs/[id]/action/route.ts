import { aiLogActionSchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { reviewAiLog } from "@/lib/server/services/admin";

/** ADM-09 — review an AI log: dismiss / warn / restrict / escalate (audited). */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/ai-logs/[id]/action">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const input = aiLogActionSchema.parse(await req.json());
    return Response.json(await reviewAiLog(caller, adminDb(), id, input));
  },
);
