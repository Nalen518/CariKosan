import { mapQuerySchema } from "@/lib/contracts/listings";
import { requestClient } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { mapPins } from "@/lib/server/services/listings";

/** LST-03 — pins inside ?bbox=minLng,minLat,maxLng,maxLat + any LST-01 filter (max 300). */
export const GET = withApi(async (req: Request) => {
  const { bbox, ...filters } = mapQuerySchema.parse(queryOf(req));
  const { db } = await requestClient(req);
  return Response.json(await mapPins(db, bbox, filters));
});
