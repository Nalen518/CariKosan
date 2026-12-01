import { messagesQuerySchema, sendMessageSchema } from "@/lib/contracts/inquiries";
import { adminDb, requireAuth, requireCanWrite, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf, uuidParam } from "@/lib/server/params";
import { messages, sendMessage } from "@/lib/server/services/inquiries";

type Ctx = RouteContext<"/api/v1/inquiries/[id]/messages">;

/** INQ-03 — history, 50 per page, `?before=` cursor. */
export const GET = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant", "owner");
  const { before } = messagesQuerySchema.parse(queryOf(req));
  return Response.json(await messages(caller, id, before));
});

/** INQ-04 — send (contact-detail check, rate limit, notification). */
export const POST = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant", "owner");
  requireCanWrite(caller);
  const input = sendMessageSchema.parse(await req.json());
  return Response.json(await sendMessage(caller, adminDb(), id, input), { status: 201 });
});
