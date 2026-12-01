import { dateRangeQuerySchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { ownerCalendar, resolveRange } from "@/lib/server/services/viewings";

/** Calendar range limits (not in the contract): default 14 days, max 62 (two months). */
const DEFAULT_DAYS = 14;
const MAX_DAYS = 62;

/** VW-04 — owner calendar across all listings. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const range = resolveRange(dateRangeQuerySchema.parse(queryOf(req)), DEFAULT_DAYS, MAX_DAYS);
  return Response.json(await ownerCalendar(caller, range.from, range.to));
});
