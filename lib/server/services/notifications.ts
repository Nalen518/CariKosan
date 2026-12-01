import "server-only";
import type { Notification, NotificationType } from "@/lib/contracts/notifications";
import type { Caller } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";

/** NTF-01: newest first, plus the unread count for the bell (FR-NOTIF-01). */
export async function listNotifications(
  caller: Caller,
  unreadOnly: boolean,
  page: number,
  pageSize: number,
) {
  const from = (page - 1) * pageSize;
  let q = caller.db
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at", { count: "exact" })
    .eq("user_id", caller.userId);
  if (unreadOnly) q = q.is("read_at", null);
  const [list, unread] = await Promise.all([
    q.order("created_at", { ascending: false }).range(from, from + pageSize - 1),
    caller.db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", caller.userId)
      .is("read_at", null),
  ]);
  const rows = must(list);
  must(unread);
  const data: Notification[] = rows.map((n) => ({
    id: n.id,
    type: n.type as NotificationType,
    title: n.title,
    body: n.body,
    link: n.link,
    readAt: n.read_at,
    createdAt: n.created_at,
  }));
  return { data, page, pageSize, total: list.count ?? 0, unreadCount: unread.count ?? 0 };
}

/** NTF-02: mark one read (already-read stays as it was). */
export async function markNotificationRead(caller: Caller, id: string): Promise<void> {
  const found = must(
    await caller.db
      .from("notifications")
      .select("id, read_at")
      .eq("id", id)
      .eq("user_id", caller.userId)
      .maybeSingle(),
  );
  if (!found) throw new ApiError(404, "NOT_FOUND");
  if (found.read_at) return;
  must(
    await caller.db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", caller.userId),
  );
}

/** NTF-03: mark all read. */
export async function markAllNotificationsRead(caller: Caller): Promise<void> {
  must(
    await caller.db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", caller.userId)
      .is("read_at", null),
  );
}
