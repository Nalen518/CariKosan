import { adminVerificationsQuerySchema } from "@/lib/contracts/verification";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { adminVerifications } from "@/lib/server/services/verification";

/** ADM-03 — verification queue (oldest first). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  const { status, page, pageSize } = adminVerificationsQuerySchema.parse(queryOf(req));
  return Response.json(await adminVerifications(adminDb(), status, page, pageSize));
});
