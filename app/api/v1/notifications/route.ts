import { notificationsQuerySchema } from "@/lib/contracts/notifications";
import { requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { listNotifications } from "@/lib/server/services/notifications";

/** NTF-01 — my notifications + unreadCount. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  const { page, pageSize, unreadOnly } = notificationsQuerySchema.parse(queryOf(req));
  return Response.json(await listNotifications(caller, unreadOnly ?? false, page, pageSize));
});
