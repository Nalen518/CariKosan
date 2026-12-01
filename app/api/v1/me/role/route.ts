import { chooseRoleSchema } from "@/lib/contracts/me";
import { requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { chooseRole } from "@/lib/server/services/me";

/** ME-03 — one-time role pick after Google sign-up (409 INVALID_STATE if already chosen). */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  const { role } = chooseRoleSchema.parse(await req.json());
  return Response.json(await chooseRole(caller, role));
});
