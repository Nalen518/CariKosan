import { z } from "zod";
import type { HouseRules, PriceBreakdown, Facility } from "@/lib/contracts/listings";
import { csv } from "@/lib/contracts/listings";

// FAV-01…04 (API_Contract.md §3.6).

/** FAV-04: 2–3 listing IDs (FR-FAV-02), optional campus for distance. */
export const compareQuerySchema = z
  .object({
    ids: csv(z.uuid())
      .refine((ids) => new Set(ids).size === ids.length, { message: "duplicate id" })
      .refine((ids) => ids.length >= 2 && ids.length <= 3, { message: "compare 2 to 3 listings" }),
    campusId: z.string().min(1).max(64).optional(),
  })
  .strip();

export type CompareRow = {
  listingId: string;
  title: string;
  price: PriceBreakdown;
  distanceKm: number | null;
  facilities: Facility[];
  rules: HouseRules;
  ownerVerified: boolean;
  rating: { average: number | null; count: number };
};
