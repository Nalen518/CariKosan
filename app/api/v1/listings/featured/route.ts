import { requestClient } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { featuredListings } from "@/lib/server/services/listings";

/** LST-02 — Home shortlist, max 8 (D-3). */
export const GET = withApi(async (req: Request) => {
  const { db } = await requestClient(req);
  return Response.json({ data: await featuredListings(db) });
});
