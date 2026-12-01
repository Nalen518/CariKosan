import { describe, expect, it } from "vitest";
import {
  availabilitySchema,
  listingInputSchema,
  listingSearchQuerySchema,
  mapQuerySchema,
  photoUploadRequestSchema,
} from "@/lib/contracts/listings";
import { seasonalBanner } from "@/lib/config/site";

const price = {
  rent: 1300000,
  electricity: { mode: "estimate", amount: 100000 },
  water: { mode: "included", amount: 0 },
  wifi: { mode: "included", amount: 0 },
  cleaning: { mode: "fixed", amount: 25000 },
  deposit: 500000,
};

describe("OWN-02/04 listingInputSchema (FR-OWN-02 pricing validation)", () => {
  it("accepts the contract example and partial drafts", () => {
    expect(
      listingInputSchema.safeParse({ price, gender: "putri", totalRooms: 6, availableRooms: 2 })
        .success,
    ).toBe(true);
    expect(listingInputSchema.safeParse({ kosName: "Kos Sri Rejeki" }).success).toBe(true);
  });

  it("ignores a client-sent monthlyTotal (server computes it)", () => {
    expect(listingInputSchema.safeParse({ price: { ...price, monthlyTotal: 1 } }).success).toBe(
      true,
    );
  });

  it("rejects bad money: rent 0, decimals, negatives, included fee with an amount", () => {
    const bad = [
      { ...price, rent: 0 },
      { ...price, rent: 1300000.5 },
      { ...price, deposit: -1 },
      { ...price, water: { mode: "included", amount: 5000 } },
      { ...price, wifi: { mode: "fixed" } },
    ];
    for (const p of bad) expect(listingInputSchema.safeParse({ price: p }).success).toBe(false);
  });

  it("rejects availableRooms > totalRooms, unknown facilities and unknown fields", () => {
    expect(listingInputSchema.safeParse({ totalRooms: 2, availableRooms: 3 }).success).toBe(false);
    expect(listingInputSchema.safeParse({ facilities: ["kolam_renang"] }).success).toBe(false);
    expect(listingInputSchema.safeParse({ status: "active" }).success).toBe(false);
  });

  it("validates curfew as HH:MM or null", () => {
    const rules = { cookingAllowed: true, guestPolicy: "any", petsAllowed: false };
    expect(listingInputSchema.safeParse({ rules: { ...rules, curfew: "22:00" } }).success).toBe(
      true,
    );
    expect(listingInputSchema.safeParse({ rules: { ...rules, curfew: null } }).success).toBe(true);
    expect(listingInputSchema.safeParse({ rules: { ...rules, curfew: "10pm" } }).success).toBe(
      false,
    );
  });
});

describe("LST-01 query", () => {
  it("parses comma lists, booleans and numbers", () => {
    const q = listingSearchQuerySchema.parse({
      priceMax: "1500000",
      area: "Sleman, Depok",
      facilities: "wifi,ac",
      cookingAllowed: "true",
      campusId: "ugm-ft",
      maxDistanceKm: "2",
      sort: "-rating",
    });
    expect(q).toMatchObject({
      page: 1,
      pageSize: 20,
      priceMax: 1500000,
      area: ["Sleman", "Depok"],
      facilities: ["wifi", "ac"],
      cookingAllowed: true,
      maxDistanceKm: 2,
      sort: "-rating",
    });
  });

  it("requires campusId for distance sort/filter and rejects unknown sorts", () => {
    expect(listingSearchQuerySchema.safeParse({ sort: "distance" }).success).toBe(false);
    expect(listingSearchQuerySchema.safeParse({ maxDistanceKm: "2" }).success).toBe(false);
    expect(listingSearchQuerySchema.safeParse({ sort: "price" }).success).toBe(false);
    expect(listingSearchQuerySchema.safeParse({ pageSize: "51" }).success).toBe(false);
  });

  it("LST-03 bbox must be minLng,minLat,maxLng,maxLat", () => {
    expect(mapQuerySchema.parse({ bbox: "110.3,-7.8,110.4,-7.7" }).bbox).toEqual([
      110.3, -7.8, 110.4, -7.7,
    ]);
    expect(mapQuerySchema.safeParse({ bbox: "110.4,-7.8,110.3,-7.7" }).success).toBe(false);
    expect(mapQuerySchema.safeParse({ bbox: "1,2,3" }).success).toBe(false);
  });
});

describe("OWN-07 / OWN-12", () => {
  it("limits uploads to 10 images of ≤ 5 MB", () => {
    const f = { contentType: "image/jpeg", sizeBytes: 812345 };
    expect(photoUploadRequestSchema.safeParse({ files: [f] }).success).toBe(true);
    expect(photoUploadRequestSchema.safeParse({ files: Array(11).fill(f) }).success).toBe(false);
    expect(photoUploadRequestSchema.safeParse({ files: [{ ...f, sizeBytes: 6e6 }] }).success).toBe(
      false,
    );
    expect(
      photoUploadRequestSchema.safeParse({ files: [{ ...f, contentType: "image/gif" }] }).success,
    ).toBe(false);
  });

  it("validates weekly hours and dates", () => {
    const ok = {
      slotMinutes: 30,
      weekly: [{ weekday: 1, start: "09:00", end: "17:00" }],
      blockedDates: ["2026-08-17"],
    };
    expect(availabilitySchema.safeParse(ok).success).toBe(true);
    expect(
      availabilitySchema.safeParse({
        ...ok,
        weekly: [{ weekday: 8, start: "09:00", end: "17:00" }],
      }).success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        ...ok,
        weekly: [{ weekday: 1, start: "17:00", end: "09:00" }],
      }).success,
    ).toBe(false);
    expect(availabilitySchema.safeParse({ ...ok, blockedDates: ["17-08-2026"] }).success).toBe(
      false,
    );
  });
});

describe("REF-03 seasonal banner (D-4)", () => {
  it("is active from 1 July to 31 August WIB", () => {
    expect(seasonalBanner(new Date("2026-07-01T00:30:00+07:00"))).toMatchObject({
      active: true,
      until: "2026-08-31",
    });
    expect(seasonalBanner(new Date("2026-08-31T23:00:00+07:00")).active).toBe(true);
    // 31 Aug 18:00 UTC is already 1 Sep in Jakarta.
    expect(seasonalBanner(new Date("2026-08-31T18:00:00Z"))).toEqual({
      active: false,
      message: null,
      until: null,
    });
    expect(seasonalBanner(new Date("2026-11-29T10:00:00+07:00")).active).toBe(false);
  });
});
