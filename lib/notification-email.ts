import type { NotificationPrefs } from "@/lib/contracts/me";
import { DEFAULT_NOTIFICATION_PREFS } from "@/lib/contracts/me";

// FR-NOTIF-02 / API_Contract.md §3.12: which notification types are also sent by email, and the
// ME-02 switch that controls each. `verification_decided` goes to owners, who have no settings
// screen for it, so it has no switch and is always sent.

export type EmailNotificationType =
  | "viewing_confirmed"
  | "viewing_reminder"
  | "viewing_unconfirmed_24h"
  | "report_resolved"
  | "verification_decided"
  | "inquiry_message";

export const EMAIL_PREF: Record<EmailNotificationType, keyof NotificationPrefs | null> = {
  viewing_confirmed: "emailViewingReminders",
  viewing_reminder: "emailViewingReminders",
  viewing_unconfirmed_24h: "emailViewingReminders",
  report_resolved: "emailReportOutcomes",
  verification_decided: null,
  inquiry_message: "emailNewInquiries",
};

export const EMAIL_TYPES = Object.keys(EMAIL_PREF) as EmailNotificationType[];

export function isEmailType(type: string): type is EmailNotificationType {
  return type in EMAIL_PREF;
}

/** Whether this user wants this notification by email. Missing keys fall back to the defaults. */
export function wantsEmail(type: string, prefs: unknown): boolean {
  if (!isEmailType(type)) return false;
  const key = EMAIL_PREF[type];
  if (!key) return true;
  const stored =
    prefs && typeof prefs === "object" ? (prefs as Partial<NotificationPrefs>)[key] : undefined;
  return typeof stored === "boolean" ? stored : DEFAULT_NOTIFICATION_PREFS[key];
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/**
 * The email for one notification: the in-app title and body, plus a link back into the app. Only
 * app-relative links are turned into absolute URLs. No phone or email of anyone else is ever
 * included (FR-AUTH-05): the text is the same as the in-app notification.
 */
export function renderEmail(
  n: { title: string; body: string; link: string | null },
  baseUrl: string,
): { subject: string; text: string; html: string } {
  const url = n.link?.startsWith("/") ? new URL(n.link, baseUrl).toString() : null;
  const settings = new URL("/akun/pengaturan", baseUrl).toString();
  const footer = "Kamu menerima email ini karena notifikasinya aktif di akun CariKosan kamu.";
  const text = [
    n.body,
    url ? `\nBuka di CariKosan: ${url}` : "",
    `\n--\n${footer}\nAtur notifikasi: ${settings}`,
  ].join("\n");
  const html = `<!doctype html><html lang="id"><body style="font-family:system-ui,sans-serif;color:#2b211c;line-height:1.5">
<p style="font-size:16px;font-weight:600;margin:0 0 8px">${escapeHtml(n.title)}</p>
<p style="margin:0 0 16px">${escapeHtml(n.body)}</p>
${url ? `<p style="margin:0 0 24px"><a href="${escapeHtml(url)}" style="color:#a3402a;font-weight:600">Buka di CariKosan</a></p>` : ""}
<p style="font-size:12px;color:#7a6a60;margin:0">${escapeHtml(footer)} <a href="${escapeHtml(settings)}" style="color:#7a6a60">Atur notifikasi</a></p>
</body></html>`;
  return { subject: `${n.title} · CariKosan`, text, html };
}
