import { createReportSchema } from "@/lib/contracts/reports";
import { adminDb, requireAuth, requireCanWrite, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { idempotent } from "@/lib/server/idempotency";
import { createReport } from "@/lib/server/services/reports";

/** RPT-01 — report a listing or an owner (rate limited, Idempotency-Key §1.8). */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  requireCanWrite(caller);
  const input = createReportSchema.parse(await req.json());
  const admin = adminDb();
  return idempotent(req, caller, admin, async () => ({
    status: 201,
    body: await createReport(caller, admin, input),
  }));
});
