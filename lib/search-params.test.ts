import { describe, expect, it } from "vitest";
import { toListingQuery, toQueryString } from "@/lib/search-params";
import { listingSearchQuerySchema } from "@/lib/contracts/listings";
import { formatKm, includedNote, initials, placeLine, stayLabel } from "@/lib/listing-labels";

describe("toListingQuery (FR-FLT-03)", () => {
  it("joins repeated keys, strips money formatting and drops empties", () => {
    const q = toListingQuery({
      facilities: ["wifi", "ac", "wifi"],
      priceMin: "",
      priceMax: "1.500.000",
      gender: "putri",
      campusId: "ugm-ft",
      maxDistanceKm: "2",
      view: "peta",
    });
    expect(q).toEqual({
      facilities: "wifi,ac",
      priceMax: "1500000",
      gender: "putri",
      campusId: "ugm-ft",
      maxDistanceKm: "2",
    });
    expect(listingSearchQuerySchema.safeParse(q).success).toBe(true);
  });

  it("drops distance filter and sort without a campus, and page 1", () => {
    expect(toListingQuery({ maxDistanceKm: "2", sort: "distance", page: "1" })).toEqual({});
    expect(toListingQuery({ sort: "-rating", page: "2" })).toEqual({ sort: "-rating", page: "2" });
    expect(toQueryString({})).toBe("");
    expect(toQueryString({ gender: "putra" })).toBe("?gender=putra");
  });
});

describe("listing labels", () => {
  it("formats distance, included fees and the place line", () => {
    expect(formatKm(0.9)).toBe("900 m");
    expect(formatKm(1.2)).toBe("1,2 km");
    expect(includedNote(["electricity", "water", "wifi"])).toBe("Udah termasuk listrik, air, WiFi");
    expect(includedNote(["wifi"])).toBe("Udah termasuk WiFi");
    expect(includedNote([])).toBeNull();
    expect(placeLine({ area: "Sagan", distanceKm: 1.2 }, "FT UGM")).toBe(
      "Sagan, 1,2 km dari FT UGM",
    );
    expect(placeLine({ area: "Sagan", distanceKm: null }, "FT UGM")).toBe("Sagan");
  });
});

describe("review labels (FR-REV-03)", () => {
  it("formats the verified stay period and owner initials", () => {
    expect(stayLabel({ from: "2024-08", to: "2026-06" })).toBe("Ngekos Agu 2024 s.d. Jun 2026");
    expect(stayLabel({ from: "2025-01", to: "2025-12" })).toBe("Ngekos Jan s.d. Des 2025");
    expect(stayLabel({ from: "2024-08", to: null })).toBe("Ngekos sejak Agu 2024");
    expect(initials("Ibu Sri Rejeki")).toBe("IS");
    expect(initials("")).toBe("?");
  });
});
