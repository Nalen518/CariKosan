// Display text for listing data (UI text in Bahasa Indonesia). Shared by client and server.
import type { Facility, FeeKey, Gender, ListingCard } from "@/lib/contracts/listings";

export const FACILITY_LABELS: Record<Facility, string> = {
  ac: "AC",
  wifi: "WiFi",
  kamar_mandi_dalam: "Kamar mandi dalam",
  water_heater: "Water heater",
  kasur: "Kasur",
  lemari: "Lemari",
  meja: "Meja",
  dapur: "Dapur",
  parkir_motor: "Parkir motor",
  parkir_mobil: "Parkir mobil",
  laundry: "Laundry",
  cctv: "CCTV",
};

export const FEE_LABELS: Record<FeeKey, string> = {
  electricity: "listrik",
  water: "air",
  wifi: "WiFi",
  cleaning: "kebersihan",
};

export const GENDER_LABELS: Record<Gender, string> = {
  putri: "Kos Putri",
  putra: "Kos Putra",
  campur: "Kos Campur",
};

/** 0.9 → "900 m", 1.2 → "1,2 km". */
export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
}

/** Card note as in Figma, e.g. "Udah termasuk listrik, air, WiFi"; null when nothing is included. */
export function includedNote(fees: FeeKey[]): string | null {
  return fees.length ? `Udah termasuk ${fees.map((f) => FEE_LABELS[f]).join(", ")}` : null;
}

/** "Sagan, 1,2 km dari FT UGM" (distance only when a campus was chosen). */
export function placeLine(l: Pick<ListingCard, "area" | "distanceKm">, campusShort?: string) {
  return l.distanceKm != null && campusShort
    ? `${l.area}, ${formatKm(l.distanceKm)} dari ${campusShort}`
    : l.area;
}

/** First few facilities for the card ("WiFi, Dapur, Kamar mandi dalam"). */
export function facilitySummary(facilities: Facility[], max = 3): string {
  return facilities
    .slice(0, max)
    .map((f) => FACILITY_LABELS[f])
    .join(", ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2024-08" → "Agu 2024" */
export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** FR-REV-03 Verified Stay badge: "Ngekos Agu 2024 s.d. Jun 2026", "Ngekos Jan s.d. Des 2025", "Ngekos sejak Agu 2024". */
export function stayLabel(stay: { from: string; to: string | null }): string {
  if (!stay.to) return `Ngekos sejak ${monthLabel(stay.from)}`;
  const sameYear = stay.from.slice(0, 4) === stay.to.slice(0, 4);
  const from = sameYear ? MONTHS[Number(stay.from.slice(5, 7)) - 1] : monthLabel(stay.from);
  return `Ngekos ${from} s.d. ${monthLabel(stay.to)}`;
}

/** "Ibu Sri" → "IS" */
export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}
