import "server-only";
import type { Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import type { EmailSender } from "@/lib/server/adapters/email";
import { EMAIL_TYPES, renderEmail, wantsEmail } from "@/lib/notification-email";

// JOB-05: emails for in-app notifications (FR-NOTIF-02, API_Contract.md §3.12). Every notification
// is created in the database (private.notify); this job picks up the recent ones that should also
// go out by email. `email_sent_at` marks a notification as handled: sent, or not wanted by the
// user's settings. Rows are claimed before sending so two overlapping runs never send twice.

/** Older notifications are not emailed late (a 2-day-old reminder is noise). */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const BATCH = 50;

export type EmailJobResult = {
  configured: boolean;
  sent: number;
  skipped: number;
  failed: number;
};

export async function sendNotificationEmails(
  admin: Db,
  sender: EmailSender,
  baseUrl: string,
  now: Date = new Date(),
): Promise<EmailJobResult> {
  const result: EmailJobResult = { configured: sender.configured, sent: 0, skipped: 0, failed: 0 };
  // Not configured yet (OI-4 waits for the domain): leave everything for when it is.
  if (!sender.configured) return result;

  const rows = must(
    await admin
      .from("notifications")
      .select(
        "id, user_id, type, title, body, link, profiles!inner(notification_prefs, deleted_at, status)",
      )
      .is("email_sent_at", null)
      .in("type", EMAIL_TYPES)
      .gte("created_at", new Date(now.getTime() - MAX_AGE_MS).toISOString())
      .order("created_at")
      .limit(BATCH),
  );

  const emails = new Map<string, string | null>();
  async function emailOf(userId: string): Promise<string | null> {
    if (!emails.has(userId)) {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      emails.set(userId, error ? null : (data.user?.email ?? null));
    }
    return emails.get(userId)!;
  }

  for (const n of rows) {
    const claimed = must(
      await admin
        .from("notifications")
        .update({ email_sent_at: now.toISOString() })
        .eq("id", n.id)
        .is("email_sent_at", null)
        .select("id"),
    );
    if (!claimed.length) continue; // another run has it

    const p = n.profiles;
    const to =
      p.deleted_at || p.status === "suspended" || !wantsEmail(n.type, p.notification_prefs)
        ? null
        : await emailOf(n.user_id);
    if (!to) {
      result.skipped++;
      continue;
    }
    try {
      await sender.send({ to, idempotencyKey: n.id, ...renderEmail(n, baseUrl) });
      result.sent++;
    } catch (err) {
      // Release the claim so the next run retries (within the 24 h window). No address logged.
      result.failed++;
      console.error("notification email failed", {
        notificationId: n.id,
        message: err instanceof Error ? err.message : "unknown",
      });
      await admin.from("notifications").update({ email_sent_at: null }).eq("id", n.id);
    }
  }
  return result;
}
