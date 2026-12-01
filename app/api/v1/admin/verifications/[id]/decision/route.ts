import { verificationDecisionSchema } from "@/lib/contracts/verification";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { decideVerification } from "@/lib/server/services/verification";

/** ADM-05 — approve / reject with rationale; deletes the KTP image and OCR fields. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/verifications/[id]/decision">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const input = verificationDecisionSchema.parse(await req.json());
    return Response.json(await decideVerification(caller, adminDb(), id, input));
  },
);
