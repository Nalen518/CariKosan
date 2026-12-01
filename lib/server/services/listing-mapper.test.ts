import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("ListingCard includedFees", () => {
  it("lists fees whose mode is included, in PriceBreakdown order", async () => {
    const { includedFees } = await import("@/lib/server/services/listing-mapper");
    const row = {
      electricity_mode: "estimate",
      water_mode: "included",
      wifi_mode: "included",
      cleaning_mode: "fixed",
    } as Parameters<typeof includedFees>[0];
    expect(includedFees(row)).toEqual(["water", "wifi"]);
    expect(
      includedFees({
        ...row,
        water_mode: "fixed",
        wifi_mode: "fixed",
      } as Parameters<typeof includedFees>[0]),
    ).toEqual([]);
  });
});
