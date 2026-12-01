// Viewing slot generation (VW-01, BR-05). Pure functions so they can be unit tested.
// Asia/Jakarta has no DST, so WIB is always UTC+07:00.

import type { Availability } from "@/lib/contracts/listings";
import type { Slot } from "@/lib/contracts/viewings";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" of an instant, in WIB. */
export function wibDate(at: Date): string {
  return new Date(at.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** ISO 8601 with +07:00, e.g. "2026-07-02T09:00:00+07:00" (§1.5). */
export function toWibIso(at: Date | string): string {
  const d = typeof at === "string" ? new Date(at) : at;
  return new Date(d.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 19) + "+07:00";
}

/** Date + N days, both "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Number of days from `from` to `to` inclusive. */
export function daysInclusive(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/** ISO weekday of a WIB calendar date: 1 = Monday … 7 = Sunday (OWN-12). */
function weekday(date: string): number {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);

export type Busy = { start: Date; end: Date };

/**
 * Free slots between two WIB dates (inclusive): inside weekly hours, not on a blocked date,
 * not overlapping a requested/confirmed viewing, and starting >= `minLeadMinutes` from now.
 */
export function freeSlots(opts: {
  availability: Availability;
  busy: Busy[];
  from: string;
  to: string;
  now: Date;
  minLeadMinutes: number;
}): Slot[] {
  const { availability, busy, from, to, now, minLeadMinutes } = opts;
  const step = availability.slotMinutes * 60_000;
  const earliest = now.getTime() + minLeadMinutes * 60_000;
  const blocked = new Set(availability.blockedDates);
  const slots: Slot[] = [];
  const seen = new Set<number>();

  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (blocked.has(date)) continue;
    const windows = availability.weekly
      .filter((w) => w.weekday === weekday(date))
      .sort((a, b) => a.start.localeCompare(b.start));
    for (const w of windows) {
      const end = at(date, w.end).getTime();
      for (let s = at(date, w.start).getTime(); s + step <= end; s += step) {
        if (s < earliest || seen.has(s)) continue;
        const e = s + step;
        if (busy.some((b) => b.start.getTime() < e && b.end.getTime() > s)) continue;
        seen.add(s);
        slots.push({ start: toWibIso(new Date(s)), end: toWibIso(new Date(e)) });
      }
    }
  }
  return slots;
}
