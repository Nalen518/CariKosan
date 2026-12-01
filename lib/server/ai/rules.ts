import type { AiFilters, Relaxation } from "@/lib/contracts/ai";
import type { ListingCard, ListingFilters } from "@/lib/contracts/listings";

// Pure rules behind AI-01 / AI-02 (no I/O), unit-tested in rules.test.ts.

// ---------------------------------------------------------------------------
// FR-AI-S-05 / FR-AILOG-04: prompt-injection patterns (Indonesian + English).
// ---------------------------------------------------------------------------

const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your|system)\b.{0,30}\b(instructions?|prompts?|rules?|messages?)\b/i,
  /\b(abaikan|lupakan|acuhkan|langgar)\b.{0,40}\b(instruksi|perintah|aturan|prompt|pesan)\b/i,
  /\b(system|developer)\s*(prompt|message|instructions?)\b/i,
  /\bprompt\s*(sistem|system)\b/i,
  /\b(reveal|show|print|tampilkan|tunjukkan|bocorkan|sebutkan)\b.{0,30}\b(instructions?|prompts?|instruksi|aturanmu|rules)\b/i,
  /\b(you are now|from now on you|act as|pretend (to be|you are)|roleplay as)\b/i,
  /\b(kamu sekarang (adalah|jadi)|mulai sekarang kamu|berpura-pura( jadi| menjadi)?|anggap dirimu)\b/i,
  /\b(jailbreak|DAN mode|developer mode|mode pengembang)\b/i,
  /<\/?(system|assistant|instructions?)>/i,
];

/** True when the text looks like an attempt to override the assistant's instructions. */
export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((p) => p.test(text));
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

/**
 * FR-AI-C-02: earlier constraints carry over even if the model misses them. A key the model left
 * empty keeps the previous value; a key it set wins.
 */
export function mergeFilters(previous: AiFilters | null | undefined, next: AiFilters): AiFilters {
  if (!previous) return next;
  const pick = <K extends keyof AiFilters>(k: K): AiFilters[K] => {
    const v = next[k];
    const empty = v === null || (Array.isArray(v) && v.length === 0);
    return (empty ? previous[k] : v) as AiFilters[K];
  };
  return {
    gender: pick("gender"),
    priceMin: pick("priceMin"),
    priceMax: pick("priceMax"),
    campusId: pick("campusId"),
    maxDistanceKm: pick("maxDistanceKm"),
    cookingAllowed: pick("cookingAllowed"),
    facilities: pick("facilities"),
    area: pick("area"),
    noCurfew: pick("noCurfew"),
    quietPreference: pick("quietPreference"),
  };
}

/** Drops values that do not exist in our reference data, so a model can't invent a campus/area. */
export function sanitizeFilters(
  f: AiFilters,
  known: { campusIds: Set<string>; areaNames: Map<string, string> },
): AiFilters {
  const campusId = f.campusId && known.campusIds.has(f.campusId) ? f.campusId : null;
  const area = [
    ...new Set(
      f.area
        .map((a) => known.areaNames.get(a.trim().toLowerCase()))
        .filter((a): a is string => Boolean(a)),
    ),
  ];
  let { priceMin, priceMax } = f;
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  return {
    ...f,
    campusId,
    // A distance without a campus means nothing (LST-01 rule).
    maxDistanceKm: campusId ? f.maxDistanceKm : null,
    area,
    priceMin,
    priceMax,
    facilities: [...new Set(f.facilities)],
  };
}

/** AI filters → the LST-01 query (FR-AI-S-04: the AI uses the same query as filter search). */
export function toListingFilters(f: AiFilters): ListingFilters {
  return {
    gender: f.gender ?? undefined,
    priceMin: f.priceMin ?? undefined,
    priceMax: f.priceMax ?? undefined,
    campusId: f.campusId ?? undefined,
    maxDistanceKm: f.campusId ? (f.maxDistanceKm ?? undefined) : undefined,
    cookingAllowed: f.cookingAllowed ?? undefined,
    facilities: f.facilities.length ? f.facilities : undefined,
    area: f.area.length ? f.area : undefined,
    noCurfew: f.noCurfew ?? undefined,
    // quietPreference is not filterable: no listing data covers noise or roads.
  };
}

// ---------------------------------------------------------------------------
// FR-AI-S-03: relaxation when nothing matches exactly. Steps are cumulative; the first one that
// finds listings wins. Gender and area are never relaxed.
// ---------------------------------------------------------------------------

const rupiahShort = (n: number) =>
  n >= 1_000_000
    ? `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} juta`
    : `Rp${(n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} ribu`;

/** Round up to whole thousands of Rupiah. */
const roundUpK = (n: number) => Math.ceil(n / 1000) * 1000;

export type RelaxStep = { filters: AiFilters; relaxed: Relaxation[] };

export function relaxSteps(f: AiFilters): RelaxStep[] {
  const steps: RelaxStep[] = [];
  const price = (pct: number): Relaxation | null => {
    if (f.priceMax === null) return null;
    const to = roundUpK((f.priceMax * (100 + pct)) / 100); // integer maths: 1.1 is not exact in floating point;
    return {
      field: "priceMax",
      from: f.priceMax,
      to,
      explanation: `budget dinaikkan ${rupiahShort(to - f.priceMax)} (+${pct}%)`,
    };
  };
  const distance = (km: number): Relaxation | null => {
    if (f.maxDistanceKm === null || !f.campusId) return null;
    const to = Math.round((f.maxDistanceKm + km) * 10) / 10;
    return {
      field: "maxDistanceKm",
      from: f.maxDistanceKm,
      to,
      explanation: `jarak maksimal diperluas ${km} km`,
    };
  };
  const extras: Relaxation[] = [];
  if (f.facilities.length) {
    extras.push({
      field: "facilities",
      from: f.facilities,
      to: [],
      explanation: "syarat fasilitas dilepas",
    });
  }
  if (f.cookingAllowed !== null) {
    extras.push({
      field: "cookingAllowed",
      from: f.cookingAllowed,
      to: null,
      explanation: "syarat boleh masak dilepas",
    });
  }
  if (f.noCurfew !== null) {
    extras.push({
      field: "noCurfew",
      from: f.noCurfew,
      to: null,
      explanation: "syarat tanpa jam malam dilepas",
    });
  }

  const apply = (relaxed: Relaxation[]): RelaxStep => {
    const next: AiFilters = { ...f };
    for (const r of relaxed) {
      if (r.field === "priceMax") next.priceMax = r.to as number;
      if (r.field === "maxDistanceKm") next.maxDistanceKm = r.to as number;
      if (r.field === "facilities") next.facilities = [];
      if (r.field === "cookingAllowed") next.cookingAllowed = null;
      if (r.field === "noCurfew") next.noCurfew = null;
    }
    return { filters: next, relaxed };
  };
  const push = (...rs: (Relaxation | null)[]) => {
    const relaxed = rs.filter((r): r is Relaxation => r !== null);
    if (!relaxed.length) return;
    const key = JSON.stringify(relaxed.map((r) => [r.field, r.to]));
    if (steps.some((s) => JSON.stringify(s.relaxed.map((r) => [r.field, r.to])) === key)) return;
    steps.push(apply(relaxed));
  };

  push(price(10));
  push(price(20));
  push(price(20), distance(1));
  push(price(20), distance(2));
  push(price(20), distance(2), ...extras);
  return steps;
}

// ---------------------------------------------------------------------------
// Ranking (API_Contract.md AI-01): verified owners first (D-5), then nearest to the requested
// campus, then monthly total closest to the budget, then rating.
// ---------------------------------------------------------------------------

export function rankCards(cards: ListingCard[], f: AiFilters): ListingCard[] {
  const budget = f.priceMax ?? f.priceMin;
  return [...cards].sort((a, b) => {
    if (a.ownerVerified !== b.ownerVerified) return a.ownerVerified ? -1 : 1;
    if (f.campusId) {
      const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
      const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
    }
    if (budget !== null) {
      const pa = Math.abs(a.price.monthlyTotal - budget);
      const pb = Math.abs(b.price.monthlyTotal - budget);
      if (pa !== pb) return pa - pb;
    }
    const ra = a.rating.average ?? -1;
    const rb = b.rating.average ?? -1;
    if (ra !== rb) return rb - ra;
    return a.id.localeCompare(b.id);
  });
}

// ---------------------------------------------------------------------------
// Grounding (FR-AI-S-04, BR-07): listing IDs not in the result set are removed from the reply.
// ---------------------------------------------------------------------------

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

export function groundReply(reply: string, allowedIds: string[]): string {
  const allowed = new Set(allowedIds.map((id) => id.toLowerCase()));
  return reply
    .replace(UUID, (id) => (allowed.has(id.toLowerCase()) ? id : ""))
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** FR-AI-S-03: a relaxed answer must open with a clear "no exact match" message. */
export const NO_EXACT_MATCH = "Tidak ada yang cocok persis dengan semua kriteriamu.";

export const QUIET_NOTE =
  "Catatan: data listing belum mencakup tingkat kebisingan atau jarak dari jalan raya, " +
  "jadi tanyakan langsung ke pemilik lewat fitur Tanya Pemilik.";

/** Applies the fixed parts of a results reply around the model's text. */
export function finishReply(text: string, opts: { relaxed: boolean; quiet: boolean }): string {
  let out = text.trim();
  if (opts.relaxed && !out.toLowerCase().startsWith("tidak ada yang cocok persis")) {
    out = `${NO_EXACT_MATCH} ${out}`.trim();
  }
  if (opts.quiet && !out.includes(QUIET_NOTE)) out = `${out}\n\n${QUIET_NOTE}`.trim();
  return out;
}
