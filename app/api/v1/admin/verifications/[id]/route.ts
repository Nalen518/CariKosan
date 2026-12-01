import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { adminVerificationDetail } from "@/lib/server/services/verification";

/** ADM-04 — OCR fields, confidence and a ≤ 5-minute signed KTP image URL (audited). */
export const GET = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/verifications/[id]">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const res = Response.json(await adminVerificationDetail(caller, adminDb(), id));
    // KTP data must not sit in any cache.
    res.headers.set("Cache-Control", "no-store");
    return res;
  },
);
