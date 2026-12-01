import { listingInputSchema, listingSearchQuerySchema } from "@/lib/contracts/listings";
import { requestClient, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { searchListings } from "@/lib/server/services/listings";
import { createListing } from "@/lib/server/services/owner-listings";

/** LST-01 — filter search over active listings (paginated ListingCard[]). */
export const GET = withApi(async (req: Request) => {
  const { page, pageSize, ...filters } = listingSearchQuerySchema.parse(queryOf(req));
  const { db } = await requestClient(req);
  return Response.json(await searchListings(db, filters, page, pageSize));
});

/** OWN-02 — create a listing as draft. */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const input = listingInputSchema.parse(await req.json());
  return Response.json(await createListing(caller, input), { status: 201 });
});
