import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { requireInternal } from "@/lib/server/internal";
import { unconfirmedViewings } from "@/lib/server/services/jobs";

/** JOB-02 — every 15 min: requests unconfirmed for 24 h → tenant gets alternative slots. */
export const POST = withApi(async (req: Request) => {
  requireInternal(req);
  return Response.json(await unconfirmedViewings(adminDb()));
});
