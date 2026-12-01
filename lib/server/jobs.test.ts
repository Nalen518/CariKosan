import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { alternativesText, formatWib, MAX_ALTERNATIVES } =
  await import("@/lib/server/services/jobs");

describe("JOB-02 alternative slots text (FR-VIEW-04)", () => {
  it("formats in WIB like the SQL notifications", () => {
    expect(formatWib("2026-12-03T03:00:00Z")).toBe("3 Des 2026, 10.00 WIB");
    expect(formatWib("2026-12-31T17:30:00Z")).toBe("1 Jan 2027, 00.30 WIB");
  });
  it("lists at most three slots, nothing when there are none", () => {
    const starts = [
      "2026-12-03T10:00:00+07:00",
      "2026-12-03T11:00:00+07:00",
      "2026-12-04T09:00:00+07:00",
      "2026-12-04T10:00:00+07:00",
    ];
    expect(MAX_ALTERNATIVES).toBe(3);
    expect(alternativesText(starts)).toBe(
      "Jadwal kosong lain: 3 Des 2026, 10.00 WIB; 3 Des 2026, 11.00 WIB; 4 Des 2026, 09.00 WIB.",
    );
    expect(alternativesText([])).toBe("");
  });
});
