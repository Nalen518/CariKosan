import { describe, expect, it } from "vitest";
import type { Availability } from "@/lib/contracts/listings";
import { addDays, daysInclusive, freeSlots, toWibIso, wibDate } from "@/lib/server/slots";

// 2026-07-06 is a Monday (weekday 1).
const avail: Availability = {
  slotMinutes: 30,
  weekly: [
    { weekday: 1, start: "09:00", end: "10:30" },
    { weekday: 3, start: "13:00", end: "14:00" },
  ],
  blockedDates: [],
};
const longAgo = new Date("2026-01-01T00:00:00Z");
const base = { availability: avail, busy: [], now: longAgo, minLeadMinutes: 120 };

describe("WIB helpers", () => {
  it("formats instants in +07:00", () => {
    expect(toWibIso(new Date("2026-07-06T02:00:00Z"))).toBe("2026-07-06T09:00:00+07:00");
    expect(wibDate(new Date("2026-07-05T18:30:00Z"))).toBe("2026-07-06"); // 01:30 WIB next day
  });
  it("adds and counts days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysInclusive("2026-07-01", "2026-07-14")).toBe(14);
  });
});

describe("freeSlots (BR-05)", () => {
  it("fills weekly hours with whole slots only", () => {
    const slots = freeSlots({ ...base, from: "2026-07-06", to: "2026-07-08" });
    expect(slots.map((s) => s.start)).toEqual([
      "2026-07-06T09:00:00+07:00",
      "2026-07-06T09:30:00+07:00",
      "2026-07-06T10:00:00+07:00",
      "2026-07-08T13:00:00+07:00",
      "2026-07-08T13:30:00+07:00",
    ]);
    expect(slots[0]!.end).toBe("2026-07-06T09:30:00+07:00");
  });

  it("drops a slot that does not fit before the window ends", () => {
    const slots = freeSlots({
      ...base,
      availability: { ...avail, slotMinutes: 60 },
      from: "2026-07-06",
      to: "2026-07-06",
    });
    expect(slots.map((s) => s.start)).toEqual(["2026-07-06T09:00:00+07:00"]);
  });

  it("skips blocked dates", () => {
    const slots = freeSlots({
      ...base,
      availability: { ...avail, blockedDates: ["2026-07-06"] },
      from: "2026-07-06",
      to: "2026-07-08",
    });
    expect(slots.every((s) => s.start.startsWith("2026-07-08"))).toBe(true);
  });

  it("removes slots overlapping requested/confirmed viewings", () => {
    const busy = [
      { start: new Date("2026-07-06T09:15:00+07:00"), end: new Date("2026-07-06T09:45:00+07:00") },
    ];
    const slots = freeSlots({ ...base, busy, from: "2026-07-06", to: "2026-07-06" });
    expect(slots.map((s) => s.start)).toEqual(["2026-07-06T10:00:00+07:00"]);
  });

  it("needs at least 2 h lead time", () => {
    const now = new Date("2026-07-06T07:30:00+07:00"); // earliest start = 09:30
    const slots = freeSlots({ ...base, now, from: "2026-07-06", to: "2026-07-06" });
    expect(slots.map((s) => s.start)).toEqual([
      "2026-07-06T09:30:00+07:00",
      "2026-07-06T10:00:00+07:00",
    ]);
  });

  it("returns nothing without weekly hours", () => {
    const slots = freeSlots({
      ...base,
      availability: { ...avail, weekly: [] },
      from: "2026-07-06",
      to: "2026-07-19",
    });
    expect(slots).toEqual([]);
  });
});
