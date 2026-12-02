import "server-only";
import { serverEnv } from "@/lib/env";

// Email provider adapter (SRD SI-5, OI-4: Resend, decided 2 Dec 2026). HTTPS API, no SDK.
// Until a real key and sender are set (key starts with "re_", sender is an address) it reports
// itself as not configured and nothing is sent.

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Resend de-duplicates retries with the same key for 24 h. */
  idempotencyKey: string;
};

export type EmailSender = {
  configured: boolean;
  send(email: OutgoingEmail): Promise<void>;
};

export function emailSender(): EmailSender {
  const env = serverEnv();
  const key = env.EMAIL_PROVIDER_API_KEY;
  const from = env.EMAIL_FROM;
  const configured = key.startsWith("re_") && from.includes("@");
  return {
    configured,
    async send(email) {
      if (!configured) throw new Error("email provider is not configured");
      const res = await fetch(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": email.idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        // Status only: the response may echo the recipient address, which is never logged.
        throw new Error(`email provider responded ${res.status}`);
      }
    },
  };
}
