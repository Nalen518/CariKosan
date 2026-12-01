import { requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { markAllNotificationsRead } from "@/lib/server/services/notifications";

/** NTF-03 — mark all read. */
export const PATCH = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  await markAllNotificationsRead(caller);
  return new Response(null, { status: 204 });
});
