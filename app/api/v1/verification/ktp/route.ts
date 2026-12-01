import { ktpSubmitSchema } from "@/lib/contracts/verification";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { submitKtp } from "@/lib/server/services/verification";

/** VER-02 — submit with consent → OCR → admin queue. Always 202 once image and consent are valid. */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const { path } = ktpSubmitSchema.parse(await req.json());
  return Response.json(await submitKtp(caller, adminDb(), path), { status: 202 });
});
