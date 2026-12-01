// Dates and times are shown in Asia/Jakarta (API_Contract.md §1.5), in Bahasa Indonesia.

const TZ = "Asia/Jakarta";
const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...opts });

const weekdayShort = fmt({ weekday: "short" });
const weekdayLong = fmt({ weekday: "long" });
const dayNum = fmt({ day: "numeric" });
const monthShort = fmt({ month: "short" });
const time = fmt({ hour: "2-digit", minute: "2-digit", hour12: false });
const dayMonthYear = fmt({ day: "numeric", month: "short", year: "numeric" });

const d = (iso: string | Date) => (typeof iso === "string" ? new Date(iso) : iso);

/** Calendar tile: { day: "SEL", date: "4", month: "Nov" } */
export function dateTile(iso: string) {
  return {
    day: weekdayShort.format(d(iso)).replace(".", "").toUpperCase(),
    date: dayNum.format(d(iso)),
    month: monthShort.format(d(iso)).replace(".", ""),
  };
}

/** "10.00" */
export const timeLabel = (iso: string | Date) => time.format(d(iso)).replace(":", ".");

/** "Selasa, 10.00" */
export const dayTimeLabel = (iso: string) => `${weekdayLong.format(d(iso))}, ${timeLabel(iso)}`;

/** "4 Nov 2026" */
export const dateLabel = (iso: string | Date) => dayMonthYear.format(d(iso)).replace(".", "");

/** "Selasa, 4 Nov 2026, 10.00" */
export const fullLabel = (iso: string) =>
  `${weekdayLong.format(d(iso))}, ${dateLabel(iso)}, ${timeLabel(iso)}`;

/** WIB calendar date "2026-11-04" for grouping slots by day. */
export function wibDate(iso: string | Date): string {
  const parts = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d(iso));
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Today in WIB plus `days`, as "YYYY-MM-DD". */
export function wibDatePlus(days: number, now = new Date()): string {
  return wibDate(new Date(now.getTime() + days * 86_400_000));
}
