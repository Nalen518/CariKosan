import { dateRangeQuerySchema, MAX_SLOT_RANGE_DAYS } from "@/lib/contracts/viewings";
import { requestClient } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf, uuidParam } from "@/lib/server/params";
import { listingSlots, resolveRange } from "@/lib/server/services/viewings";

/** VW-01 — free slots (max 14-day range; default the next 14 days). */
export const GET = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/slots">) => {
    const id = uuidParam((await ctx.params).id);
    const range = resolveRange(
      dateRangeQuerySchema.parse(queryOf(req)),
      MAX_SLOT_RANGE_DAYS,
      MAX_SLOT_RANGE_DAYS,
    );
    const { db } = await requestClient(req);
    return Response.json(await listingSlots(db, id, range.from, range.to));
  },
);
