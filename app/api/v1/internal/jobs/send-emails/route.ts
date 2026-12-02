import { adminDb } from "@/lib/server/auth";
import { emailSender } from "@/lib/server/adapters/email";
import { withApi } from "@/lib/server/http";
import { requireInternal } from "@/lib/server/internal";
import { sendNotificationEmails } from "@/lib/server/services/notification-emails";

/**
 * JOB-05 — every 5 min: email the recent notifications that FR-NOTIF-02 sends by email, per the
 * user's ME-02 settings. Links in the email point at the origin pg_cron called (Vault app_base_url).
 */
export const POST = withApi(async (req: Request) => {
  requireInternal(req);
  const baseUrl = new URL(req.url).origin;
  return Response.json(await sendNotificationEmails(adminDb(), emailSender(), baseUrl));
});
