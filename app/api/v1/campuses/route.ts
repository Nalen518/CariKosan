import { requestClient } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { listCampuses } from "@/lib/server/services/reference";

/** REF-01 — campus/faculty points used for distance. */
export const GET = withApi(async (req: Request) => {
  const { db } = await requestClient(req);
  return Response.json({ data: await listCampuses(db) });
});
