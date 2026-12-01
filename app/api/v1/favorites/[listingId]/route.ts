import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { removeFavorite, saveFavorite } from "@/lib/server/services/favorites";

type Ctx = RouteContext<"/api/v1/favorites/[listingId]">;

/** FAV-02 — save (idempotent). */
export const PUT = withApi(async (req: Request, ctx: Ctx) => {
  const listingId = uuidParam((await ctx.params).listingId);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  await saveFavorite(caller, listingId);
  return new Response(null, { status: 204 });
});

/** FAV-03 — unsave. */
export const DELETE = withApi(async (req: Request, ctx: Ctx) => {
  const listingId = uuidParam((await ctx.params).listingId);
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  await removeFavorite(caller, listingId);
  return new Response(null, { status: 204 });
});
