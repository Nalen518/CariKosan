import { reportResolutionSchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { resolveReport } from "@/lib/server/services/admin";

/** ADM-07 — resolve a report, optional action on the listing / owner. */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/admin/reports/[id]/resolution">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "admin");
    const input = reportResolutionSchema.parse(await req.json());
    return Response.json(await resolveReport(caller, adminDb(), id, input));
  },
);
