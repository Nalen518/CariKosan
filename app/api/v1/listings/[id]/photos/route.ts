import { photoRegisterSchema } from "@/lib/contracts/listings";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { registerPhotos } from "@/lib/server/services/owner-listings";

/** OWN-08 — register uploaded photos (max 20 per listing). */
export const POST = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/photos">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    const { paths } = photoRegisterSchema.parse(await req.json());
    return Response.json(await registerPhotos(caller, adminDb(), id, paths), { status: 201 });
  },
);
