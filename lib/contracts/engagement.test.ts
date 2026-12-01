import { describe, expect, it } from "vitest";
import { compareQuerySchema } from "@/lib/contracts/favorites";
import { createReportSchema } from "@/lib/contracts/reports";
import { createReviewSchema } from "@/lib/contracts/reviews";
import { createViewingSchema, staySchema } from "@/lib/contracts/viewings";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const c = "33333333-3333-4333-8333-333333333333";
const d = "44444444-4444-4444-8444-444444444444";

describe("compare (FAV-04)", () => {
  it("takes 2–3 distinct ids", () => {
    expect(compareQuerySchema.safeParse({ ids: `${a},${b}` }).success).toBe(true);
    expect(compareQuerySchema.safeParse({ ids: `${a},${b},${c}` }).success).toBe(true);
    expect(compareQuerySchema.safeParse({ ids: a }).success).toBe(false);
    expect(compareQuerySchema.safeParse({ ids: `${a},${b},${c},${d}` }).success).toBe(false);
    expect(compareQuerySchema.safeParse({ ids: `${a},${a}` }).success).toBe(false);
  });
});

describe("reports (RPT-01)", () => {
  const base = { targetType: "listing", targetId: a } as const;
  it("needs details for reason=other", () => {
    expect(createReportSchema.safeParse({ ...base, reason: "other" }).success).toBe(false);
    expect(createReportSchema.safeParse({ ...base, reason: "other", details: "  " }).success).toBe(
      false,
    );
    expect(
      createReportSchema.safeParse({ ...base, reason: "other", details: "Alamat palsu" }).success,
    ).toBe(true);
    expect(createReportSchema.safeParse({ ...base, reason: "fake_photos" }).success).toBe(true);
  });
  it("caps details at 1000 chars", () => {
    expect(
      createReportSchema.safeParse({ ...base, reason: "other", details: "x".repeat(1001) }).success,
    ).toBe(false);
  });
});

describe("reviews (REV-02)", () => {
  it("rating 1–5 and text 20–2000", () => {
    const ok = { rating: 5, text: "Kamarnya bersih dan pemiliknya ramah.", viewingId: a };
    expect(createReviewSchema.safeParse(ok).success).toBe(true);
    expect(createReviewSchema.safeParse({ ...ok, rating: 0 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ ...ok, rating: 4.5 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ ...ok, text: "terlalu pendek" }).success).toBe(false);
  });
});

describe("viewings", () => {
  it("VW-02 start needs an offset", () => {
    expect(
      createViewingSchema.safeParse({ listingId: a, start: "2026-07-02T09:00:00+07:00" }).success,
    ).toBe(true);
    expect(
      createViewingSchema.safeParse({ listingId: a, start: "2026-07-02T09:00:00" }).success,
    ).toBe(false);
  });
  it("VW-10 months in order", () => {
    expect(staySchema.safeParse({ stayStart: "2026-08", stayEnd: null }).success).toBe(true);
    expect(staySchema.safeParse({ stayStart: "2026-08", stayEnd: "2027-07" }).success).toBe(true);
    expect(staySchema.safeParse({ stayStart: "2026-08", stayEnd: "2026-07" }).success).toBe(false);
    expect(staySchema.safeParse({ stayStart: "2026-13", stayEnd: null }).success).toBe(false);
  });
});
