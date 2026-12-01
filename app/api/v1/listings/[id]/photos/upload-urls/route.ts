import { photoUploadRequestSchema } from "@/lib/contracts/listings";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { uuidParam } from "@/lib/server/params";
import { photoUploadUrls } from "@/lib/server/services/owner-listings";

/** OWN-07 — signed upload URLs (max 10 per call, jpeg/png/webp, ≤ 5 MB). */
export const POST = withApi(
  async (req: Request, ctx: RouteContext<"/api/v1/listings/[id]/photos/upload-urls">) => {
    const id = uuidParam((await ctx.params).id);
    const caller = await requireAuth(req);
    requireRole(caller, "owner");
    const { files } = photoUploadRequestSchema.parse(await req.json());
    return Response.json(await photoUploadUrls(caller, adminDb(), id, files));
  },
);
