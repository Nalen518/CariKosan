import { z } from "zod";

// REV-01…03 (API_Contract.md §3.8).

export const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(20).max(2000),
    viewingId: z.uuid(),
  })
  .strict();
export type CreateReview = z.infer<typeof createReviewSchema>;

/** Month precision, "2026-08" (VW-10). */
export type StayPeriod = { from: string; to: string | null };

/** REV-01 public review object. */
export type PublicReview = {
  id: string;
  rating: number;
  text: string;
  authorDisplayName: string;
  verifiedStay: StayPeriod;
  createdAt: string;
};

/** REV-03: own reviews, including ones still waiting for the stay confirmation. */
export type MyReview = {
  id: string;
  listing: { id: string; title: string };
  rating: number;
  text: string;
  status: "pending_stay" | "published" | "removed";
  verifiedStay: StayPeriod | null;
  viewingId: string;
  createdAt: string;
  publishedAt: string | null;
};
