import { answerRescheduleSchema, proposeRescheduleSchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { answerReschedule, proposeReschedule } from "@/lib/server/services/viewings";

type Ctx = RouteContext<"/api/v1/viewings/[id]/reschedule">;

/** VW-07 — propose a new slot. */
export const POST = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant", "owner");
  const { start } = proposeRescheduleSchema.parse(await req.json());
  return Response.json(await proposeReschedule(caller, id, start));
});

/** VW-08 — the other participant accepts or declines. */
export const PATCH = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant", "owner");
  const { accept } = answerRescheduleSchema.parse(await req.json());
  return Response.json(await answerReschedule(caller, id, accept));
});
