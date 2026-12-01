import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { requireInternal } from "@/lib/server/internal";
import { completeViewings } from "@/lib/server/services/jobs";

/** JOB-04 — every 15 min: confirmed viewings past their end → completed. */
export const POST = withApi(async (req: Request) => {
  requireInternal(req);
  return Response.json(await completeViewings(adminDb()));
});
