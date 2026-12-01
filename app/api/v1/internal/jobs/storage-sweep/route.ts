import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { requireInternal } from "@/lib/server/internal";
import { storageSweep } from "@/lib/server/services/jobs";

/** JOB-03 — daily 03:00 WIB: abandoned KTP uploads and unregistered listing photos. */
export const POST = withApi(async (req: Request) => {
  requireInternal(req);
  return Response.json(await storageSweep(adminDb()));
});
