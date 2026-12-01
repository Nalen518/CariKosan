import { compareQuerySchema } from "@/lib/contracts/favorites";
import { requestClient } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { compareListings } from "@/lib/server/services/favorites";

/** FAV-04 — side-by-side table for 2–3 active listings. */
export const GET = withApi(async (req: Request) => {
  const { ids, campusId } = compareQuerySchema.parse(queryOf(req));
  const { db } = await requestClient(req);
  return Response.json(await compareListings(db, ids, campusId));
});
