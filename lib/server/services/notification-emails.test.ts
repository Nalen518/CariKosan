import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import type { Db } from "@/lib/server/auth";
import type { EmailSender, OutgoingEmail } from "@/lib/server/adapters/email";
import { sendNotificationEmails } from "@/lib/server/services/notification-emails";

type Row = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  email_sent_at: string | null;
  profiles: { notification_prefs: unknown; deleted_at: string | null; status: string };
};

/** Just enough of the Supabase query builder for this job. */
function fakeDb(rows: Row[], emails: Record<string, string>) {
  const db = {
    from: () => {
      let update: Partial<Row> | null = null;
      const filters: ((r: Row) => boolean)[] = [];
      const q = {
        select: () => q,
        update: (v: Partial<Row>) => ((update = v), q),
        is: (col: keyof Row, v: null) => (filters.push((r) => r[col] === v), q),
        eq: (col: keyof Row, v: unknown) => (filters.push((r) => r[col] === v), q),
        in: (col: keyof Row, v: unknown[]) => (filters.push((r) => v.includes(r[col])), q),
        gte: () => q,
        order: () => q,
        limit: () => q,
        then(resolve: (v: { data: Row[]; error: null }) => void) {
          const hit = rows.filter((r) => filters.every((f) => f(r)));
          if (update) hit.forEach((r) => Object.assign(r, update));
          resolve({ data: hit.map((r) => ({ ...r })), error: null });
        },
      };
      return q;
    },
    auth: {
      admin: {
        getUserById: async (id: string) => ({ data: { user: { email: emails[id] } }, error: null }),
      },
    },
  };
  return db as unknown as Db;
}

const row = (
  id: string,
  type: string,
  prefs: unknown = {},
  extra: Partial<Row["profiles"]> = {},
): Row => ({
  id,
  user_id: `u-${id}`,
  type,
  title: `Judul ${id}`,
  body: "Isi",
  link: "/akun/viewing",
  email_sent_at: null,
  profiles: { notification_prefs: prefs, deleted_at: null, status: "active", ...extra },
});

function sender(configured = true, fail = false) {
  const sent: OutgoingEmail[] = [];
  const s: EmailSender = {
    configured,
    send: vi.fn(async (e: OutgoingEmail) => {
      if (fail) throw new Error("email provider responded 500");
      sent.push(e);
    }),
  };
  return { s, sent };
}

describe("sendNotificationEmails (JOB-05)", () => {
  it("does nothing until the provider is configured", async () => {
    const rows = [row("a", "viewing_reminder")];
    const { s } = sender(false);
    const r = await sendNotificationEmails(fakeDb(rows, { "u-a": "a@x.id" }), s, "https://app");
    expect(r).toEqual({ configured: false, sent: 0, skipped: 0, failed: 0 });
    expect(rows[0].email_sent_at).toBeNull();
  });

  it("sends wanted emails once, skips switched-off and suspended users", async () => {
    const rows = [
      row("a", "viewing_reminder"),
      row("b", "inquiry_message"), // off by default
      row("c", "report_resolved", {}, { status: "suspended" }),
      row("d", "verification_decided", { emailReportOutcomes: false }),
    ];
    const emails = { "u-a": "a@x.id", "u-b": "b@x.id", "u-c": "c@x.id", "u-d": "d@x.id" };
    const { s, sent } = sender();
    const db = fakeDb(rows, emails);
    const r = await sendNotificationEmails(db, s, "https://app");
    expect(r).toEqual({ configured: true, sent: 2, skipped: 2, failed: 0 });
    expect(sent.map((e) => e.to)).toEqual(["a@x.id", "d@x.id"]);
    expect(sent[0].idempotencyKey).toBe("a");
    expect(sent[0].text).toContain("https://app/akun/viewing");
    expect(rows.every((x) => x.email_sent_at !== null)).toBe(true);

    // A second run finds nothing left.
    const again = await sendNotificationEmails(db, s, "https://app");
    expect(again.sent + again.skipped).toBe(0);
  });

  it("releases the claim when sending fails so the next run retries", async () => {
    const rows = [row("a", "viewing_confirmed")];
    const { s } = sender(true, true);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await sendNotificationEmails(fakeDb(rows, { "u-a": "a@x.id" }), s, "https://app");
    expect(r.failed).toBe(1);
    expect(rows[0].email_sent_at).toBeNull();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("a@x.id");
    spy.mockRestore();
  });
});
