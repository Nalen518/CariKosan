import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { verificationStatus } from "@/lib/server/services/verification";

/** VER-03 — current verification state (never the KTP fields). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  return Response.json(await verificationStatus(caller));
});
