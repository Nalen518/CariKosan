import { z } from "zod";

// RPT-01…02 (API_Contract.md §3.10).

export const REPORT_REASONS = [
  "fake_photos",
  "misleading_price",
  "owner_unresponsive",
  "other",
] as const;

export const createReportSchema = z
  .object({
    targetType: z.enum(["listing", "owner"]),
    targetId: z.uuid(),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((r) => r.reason !== "other" || Boolean(r.details), {
    message: "required when reason = other",
    path: ["details"],
  });
export type CreateReport = z.infer<typeof createReportSchema>;

export type MyReport = {
  id: string;
  targetType: "listing" | "owner";
  targetId: string;
  targetName: string | null;
  reason: (typeof REPORT_REASONS)[number];
  details: string | null;
  status: "open" | "resolved";
  outcome: "action_taken" | "no_violation" | "duplicate" | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
};
