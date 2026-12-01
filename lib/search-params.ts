// FR-FLT-03: filter state lives in the URL. HTML forms send repeated keys (facilities=a&facilities=b)
// and formatted numbers ("1.500.000"); LST-01 wants comma lists and plain integers. Shared by the
// /kos page (server) and its filter form (client).

type Raw = Record<string, string | string[] | undefined>;

const LIST_KEYS = new Set(["facilities", "area"]);
const MONEY_KEYS = new Set(["priceMin", "priceMax"]);
/** Keys the page uses itself, not LST-01 filters. */
const UI_KEYS = new Set(["view"]);

/** Normalise raw search params into LST-01 query values. Empty values are dropped. */
export function toListingQuery(raw: Raw): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || UI_KEYS.has(key)) continue;
    const values = (Array.isArray(value) ? value : [value])
      .flatMap((v) => (LIST_KEYS.has(key) ? v.split(",") : [v]))
      .map((v) => v.trim())
      .filter(Boolean);
    if (!values.length) continue;
    if (MONEY_KEYS.has(key)) {
      const digits = values[0].replace(/\D/g, "");
      if (digits) out[key] = String(Number(digits));
      continue;
    }
    out[key] = LIST_KEYS.has(key) ? [...new Set(values)].join(",") : values[0];
  }
  // Distance filters and sort only mean something with a campus (LST-01 would reject them).
  if (!out.campusId) {
    delete out.maxDistanceKm;
    if (out.sort?.replace(/^-/, "") === "distance") delete out.sort;
  }
  if (out.page === "1") delete out.page;
  return out;
}

/** Same values as a query string, for links and router navigation. */
export function toQueryString(query: Record<string, string>): string {
  const qs = new URLSearchParams(query).toString();
  return qs ? `?${qs}` : "";
}

/** Read a FormData (GET form) into the raw shape above. */
export function formDataToRaw(form: FormData): Raw {
  const raw: Record<string, string[]> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") (raw[key] ??= []).push(value);
  }
  return raw;
}
