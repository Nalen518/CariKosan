import { photoOrderSchema } from "@/lib/contracts/listings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { reorderPhotos } from "@/lib/server/services/owner-listings";

/** OWN-09 — reorder / choose cover (first = cover). */
export const PATCH = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/photos/order">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    const { photoIds } = photoOrderSchema.parse(await req.json());
    return Response.json(await reorderPhotos(caller, id, photoIds));
  },
);
