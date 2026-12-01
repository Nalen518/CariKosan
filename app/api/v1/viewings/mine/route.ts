import { myViewingsQuerySchema } from "@/lib/contracts/viewings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { myViewings } from "@/lib/server/services/viewings";

/** VW-03 — my viewings (`?when=upcoming|past`). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  const { when, page, pageSize } = myViewingsQuerySchema.parse(queryOf(req));
  return Response.json(await myViewings(caller, when, page, pageSize));
});
