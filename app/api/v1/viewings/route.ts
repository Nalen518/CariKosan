import { createViewingSchema } from "@/lib/contracts/viewings";
import { adminDb, requireAuth, requireCanWrite, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { idempotent } from "@/lib/server/idempotency";
import { createViewing } from "@/lib/server/services/viewings";

/** VW-02 — book a slot (409 SLOT_TAKEN; Idempotency-Key §1.8). */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  requireCanWrite(caller);
  const input = createViewingSchema.parse(await req.json());
  return idempotent(req, caller, adminDb(), async () => ({
    status: 201,
    body: await createViewing(caller, input),
  }));
});
