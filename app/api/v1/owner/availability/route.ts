import { availabilitySchema } from "@/lib/contracts/listings";
import { requireAuth, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { getAvailability, putAvailability } from "@/lib/server/services/owner-listings";

/** OWN-11 — weekly viewing hours + blocked dates (per owner, D-1). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  return Response.json(await getAvailability(caller));
});

/** OWN-12 — replace weekly hours + blocked dates. */
export const PUT = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "owner");
  const input = availabilitySchema.parse(await req.json());
  return Response.json(await putAvailability(caller, input));
});
