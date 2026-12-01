// Site configuration (SRD D-4: the seasonal banner comes from configuration, not an admin screen).

/**
 * Seasonal availability banner (REF-03, FR-HOME-03). Shown every year between `from` and `until`
 * (month-day, inclusive, Asia/Jakarta). Text and window follow the Home copy in Figma.
 */
export const SEASONAL_BANNER = {
  message:
    "Juli sampai Agustus itu musim cari kos. Kamar dekat kampus cepat habis, jadwalin viewing dari sekarang.",
  from: "07-01",
  until: "08-31",
} as const;

/** Today's date in WIB as YYYY-MM-DD. */
export function todayWib(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

/** REF-03 response `{ active, message, until }`. */
export function seasonalBanner(now: Date = new Date()) {
  const today = todayWib(now);
  const year = today.slice(0, 4);
  const from = `${year}-${SEASONAL_BANNER.from}`;
  const until = `${year}-${SEASONAL_BANNER.until}`;
  const active = today >= from && today <= until;
  return { active, message: active ? SEASONAL_BANNER.message : null, until: active ? until : null };
}
