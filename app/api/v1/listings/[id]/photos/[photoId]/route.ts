import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { deletePhoto } from "@/lib/server/services/owner-listings";

/** OWN-10 — remove a photo. */
export const DELETE = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/photos/[photoId]">) => {
    const params = await ctx.params;
    const id = uuidParam(params.id);
    const photoId = uuidParam(params.photoId);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    await deletePhoto(caller, adminDb(), id, photoId);
    return new Response(null, { status: 204 });
  },
);
