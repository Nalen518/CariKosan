// Shared by client and server. FeeMode matches the API contract (§2 PriceBreakdown).
export type FeeMode = "included" | "fixed" | "estimate";
export type Fee = { mode: FeeMode; amount: number };

/** Whole Rupiah as "Rp1.500.000" (NFR-A11Y-03). */
export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

/** BR-01: monthly total = rent + every fee not included in the rent. The deposit is not part of it. */
export const monthlyTotal = (rent: number, fees: Fee[]) =>
  fees.reduce((sum, f) => sum + (f.mode === "included" ? 0 : f.amount), rent);

/** FR-LST-01: each fee is shown as included, a fixed amount, or an estimate. */
export const feeLabel = (f: Fee) =>
  f.mode === "included"
    ? "Termasuk sewa"
    : f.mode === "estimate"
      ? `± ${rupiah(f.amount)}`
      : rupiah(f.amount);
