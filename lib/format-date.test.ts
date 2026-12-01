import { describe, expect, it } from "vitest";
import { dateTile, dayTimeLabel, fullLabel, timeLabel, wibDate } from "@/lib/format-date";

describe("WIB date labels (§1.5)", () => {
  const iso = "2026-11-04T10:00:00+07:00"; // Rabu

  it("formats tiles and labels in Asia/Jakarta", () => {
    expect(dateTile(iso)).toEqual({ day: "RAB", date: "4", month: "Nov" });
    expect(timeLabel(iso)).toBe("10.00");
    expect(dayTimeLabel(iso)).toBe("Rabu, 10.00");
    expect(fullLabel(iso)).toBe("Rabu, 4 Nov 2026, 10.00");
  });

  it("groups by the WIB day even late in UTC", () => {
    expect(wibDate("2026-11-04T18:30:00Z")).toBe("2026-11-05");
    expect(wibDate("2026-11-04T16:59:00Z")).toBe("2026-11-04");
  });
});
