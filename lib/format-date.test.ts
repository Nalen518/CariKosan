import { describe, expect, it } from "vitest";
import {
  addDaysYmd,
  dateTile,
  dayTimeLabel,
  fullLabel,
  isoWeekday,
  mondayOf,
  timeLabel,
  wibDate,
  wibHour,
} from "@/lib/format-date";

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

describe("calendar weeks (owner schedule, OWN-12 weekday)", () => {
  it("adds days across months and finds the Monday", () => {
    expect(addDaysYmd("2026-11-30", 3)).toBe("2026-12-03");
    expect(isoWeekday("2026-12-01")).toBe(2); // Selasa
    expect(isoWeekday("2026-12-06")).toBe(7); // Minggu
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(wibHour("2026-12-01T03:00:00Z")).toBe(10);
  });
});
