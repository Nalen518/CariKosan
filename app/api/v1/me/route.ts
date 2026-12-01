import { deleteMeSchema, updateMeSchema } from "@/lib/contracts/me";
import { adminDb, requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { deleteMe, getMe, updateMe } from "@/lib/server/services/me";

/** ME-01 — own profile, role, status, notification preferences. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  return Response.json(getMe(caller));
});

/** ME-02 — update display name, phone (private), notification preferences. */
export const PATCH = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  const input = updateMeSchema.parse(await req.json());
  return Response.json(await updateMe(caller, input));
});

/** ME-05 — delete my account. Body: { "confirm": "HAPUS" }. */
export const DELETE = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  deleteMeSchema.parse(await req.json());
  await deleteMe(caller, adminDb());
  return new Response(null, { status: 204 });
});
