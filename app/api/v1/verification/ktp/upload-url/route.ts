import { ktpUploadSchema } from "@/lib/contracts/verification";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { ktpUploadUrl } from "@/lib/server/services/verification";

/** VER-01 — signed upload URL into the private `ktp` bucket (jpeg/png, ≤ 5 MB). */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const input = ktpUploadSchema.parse(await req.json());
  return Response.json(await ktpUploadUrl(caller, adminDb(), input));
});
