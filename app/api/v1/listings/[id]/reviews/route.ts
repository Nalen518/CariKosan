import { paginationQuery } from "@/lib/contracts/common";
import { createReviewSchema } from "@/lib/contracts/reviews";
import {
  adminDb,
  requestClient,
  requireAuth,
  requireCanWrite,
  requireRole,
} from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { idempotent } from "@/lib/server/idempotency";
import { queryOf, uuidParam } from "@/lib/server/params";
import { createReview, listingReviews } from "@/lib/server/services/reviews";

type Ctx = RouteContext<"/api/v1/listings/[id]/reviews">;

/** REV-01 — published (verified-stay) reviews. */
export const GET = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  const { db } = await requestClient(req);
  return Response.json(await listingReviews(db, id, page, pageSize));
});

/** REV-02 — submit a review (Idempotency-Key §1.8). */
export const POST = withApi(async (req: Request, ctx: Ctx) => {
  const id = uuidParam((await ctx.params).id);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  requireCanWrite(caller);
  const input = createReviewSchema.parse(await req.json());
  return idempotent(req, caller, adminDb(), async () => ({
    status: 201,
    body: await createReview(caller, id, input),
  }));
});
