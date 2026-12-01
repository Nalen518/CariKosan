import { adminUsersQuerySchema } from "@/lib/contracts/admin";
import { adminDb, requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { adminUsers } from "@/lib/server/services/admin";

/** ADM-10 — user list (role / status / name or e-mail). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "admin");
  const res = Response.json(await adminUsers(adminDb(), adminUsersQuerySchema.parse(queryOf(req))));
  res.headers.set("Cache-Control", "no-store");
  return res;
});
