import { describe, expect, it } from "vitest";
import {
  aiLogActionSchema,
  aiLogsQuerySchema,
  moderationSchema,
  reportResolutionSchema,
  userStatusSchema,
  wibDayRange,
} from "@/lib/contracts/admin";

describe("ADM-02 moderation", () => {
  it("note is required only when rejecting", () => {
    expect(moderationSchema.safeParse({ decision: "approve" }).success).toBe(true);
    expect(moderationSchema.safeParse({ decision: "reject" }).success).toBe(false);
    expect(moderationSchema.safeParse({ decision: "reject", note: "   " }).success).toBe(false);
    expect(moderationSchema.safeParse({ decision: "reject", note: "Foto buram" }).success).toBe(
      true,
    );
  });
});

describe("ADM-07 / ADM-09 / ADM-11 bodies", () => {
  it("report resolution needs a note; actions may be null", () => {
    expect(
      reportResolutionSchema.safeParse({
        outcome: "action_taken",
        note: "Listing palsu",
        listingAction: "deactivate",
        ownerAction: null,
      }).success,
    ).toBe(true);
    expect(reportResolutionSchema.safeParse({ outcome: "duplicate", note: "" }).success).toBe(
      false,
    );
    expect(
      reportResolutionSchema.safeParse({ outcome: "no_violation", note: "ok", ownerAction: "ban" })
        .success,
    ).toBe(false);
  });
  it("AI log action and user status need a reason", () => {
    expect(aiLogActionSchema.safeParse({ action: "escalate", note: "cek senior" }).success).toBe(
      true,
    );
    expect(aiLogActionSchema.safeParse({ action: "warn" }).success).toBe(false);
    expect(
      userStatusSchema.safeParse({ action: "restore", reason: "banding diterima" }).success,
    ).toBe(true);
    expect(userStatusSchema.safeParse({ action: "delete", reason: "x" }).success).toBe(false);
  });
});

describe("ADM-08 query", () => {
  it("parses booleans and rejects from > to", () => {
    const q = aiLogsQuerySchema.parse({ reviewed: "false", classification: "flagged" });
    expect(q.reviewed).toBe(false);
    expect(q.page).toBe(1);
    expect(aiLogsQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(
      false,
    );
  });
});

describe("wibDayRange", () => {
  it("covers whole WIB days, inclusive", () => {
    expect(wibDayRange("2026-12-01", "2026-12-01")).toEqual({
      gte: "2026-11-30T17:00:00.000Z",
      lt: "2026-12-01T17:00:00.000Z",
    });
    expect(wibDayRange()).toEqual({ gte: undefined, lt: undefined });
  });
});
