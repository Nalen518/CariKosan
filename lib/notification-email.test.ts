import { describe, expect, it } from "vitest";
import { EMAIL_TYPES, renderEmail, wantsEmail } from "@/lib/notification-email";

describe("wantsEmail (FR-NOTIF-02)", () => {
  it("follows the matching ME-02 switch", () => {
    const prefs = {
      emailViewingReminders: false,
      emailReportOutcomes: true,
      emailNewInquiries: true,
    };
    expect(wantsEmail("viewing_reminder", prefs)).toBe(false);
    expect(wantsEmail("viewing_confirmed", prefs)).toBe(false);
    expect(wantsEmail("report_resolved", prefs)).toBe(true);
    expect(wantsEmail("inquiry_message", prefs)).toBe(true);
  });

  it("uses the defaults when a key is missing: all on except new inquiries", () => {
    expect(wantsEmail("viewing_unconfirmed_24h", {})).toBe(true);
    expect(wantsEmail("report_resolved", null)).toBe(true);
    expect(wantsEmail("inquiry_message", {})).toBe(false);
  });

  it("always sends verification decisions and never other types", () => {
    expect(wantsEmail("verification_decided", { emailReportOutcomes: false })).toBe(true);
    expect(wantsEmail("listing_moderated", {})).toBe(false);
    expect(wantsEmail("viewing_requested", {})).toBe(false);
    expect(EMAIL_TYPES).toHaveLength(6);
  });
});

describe("renderEmail", () => {
  const base = "https://carikosan.example";

  it("links app paths absolutely and escapes HTML", () => {
    const e = renderEmail(
      { title: "Viewing <dikonfirmasi>", body: "Kos A & B, besok 10.00", link: "/akun/viewing" },
      base,
    );
    expect(e.subject).toBe("Viewing <dikonfirmasi> · CariKosan");
    expect(e.text).toContain("https://carikosan.example/akun/viewing");
    expect(e.html).toContain("Viewing &lt;dikonfirmasi&gt;");
    expect(e.html).toContain("Kos A &amp; B");
    expect(e.html).toContain('href="https://carikosan.example/akun/pengaturan"');
  });

  it("never turns an outside link into a button", () => {
    const e = renderEmail({ title: "T", body: "B", link: "https://evil.example/x" }, base);
    expect(e.html).not.toContain("evil.example");
    expect(e.text).not.toContain("evil.example");
  });
});
