import { describe, expect, it } from "vitest";
import {
  isOwnKtpPath,
  ktpSubmitSchema,
  ktpUploadSchema,
  ocrStatusOf,
  verificationDecisionSchema,
} from "@/lib/contracts/verification";

const me = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const file = "33333333-3333-4333-8333-333333333333";

describe("VER-02 ocrStatus (FR-VER-03, OI-2 default 0.80)", () => {
  it("is failed when OCR gave no answer", () => {
    expect(ocrStatusOf(null)).toBe("failed");
    expect(ocrStatusOf(undefined)).toBe("failed");
    expect(ocrStatusOf(Number.NaN)).toBe("failed");
  });
  it("is low_confidence below the threshold, ok at or above it", () => {
    expect(ocrStatusOf(0.79)).toBe("low_confidence");
    expect(ocrStatusOf(0)).toBe("low_confidence");
    expect(ocrStatusOf(0.8)).toBe("ok");
    expect(ocrStatusOf(0.97)).toBe("ok");
  });
});

describe("KTP object path (NFR-SEC-08)", () => {
  it("accepts only the caller's own server-generated path", () => {
    expect(isOwnKtpPath(`ktp/${me}/${file}.jpg`, me)).toBe(true);
    expect(isOwnKtpPath(`ktp/${me}/${file}.png`, me)).toBe(true);
    expect(isOwnKtpPath(`ktp/${other}/${file}.jpg`, me)).toBe(false);
    expect(isOwnKtpPath(`ktp/${me}/${file}.gif`, me)).toBe(false);
    expect(isOwnKtpPath(`ktp/${me}/../${other}/${file}.jpg`, me)).toBe(false);
    expect(isOwnKtpPath(`ktp/${me}/x/${file}.jpg`, me)).toBe(false);
    expect(isOwnKtpPath(`listings/${me}/${file}.jpg`, me)).toBe(false);
  });
});

describe("VER-01 / VER-02 / ADM-05 schemas", () => {
  it("VER-01: jpeg/png only, ≤ 5 MB", () => {
    expect(
      ktpUploadSchema.safeParse({ contentType: "image/jpeg", sizeBytes: 1_200_000 }).success,
    ).toBe(true);
    expect(ktpUploadSchema.safeParse({ contentType: "image/webp", sizeBytes: 1000 }).success).toBe(
      false,
    );
    expect(
      ktpUploadSchema.safeParse({ contentType: "image/png", sizeBytes: 5 * 1024 * 1024 + 1 })
        .success,
    ).toBe(false);
  });
  it("VER-02: consent must be exactly true", () => {
    expect(ktpSubmitSchema.safeParse({ path: "ktp/a/b.jpg", consent: true }).success).toBe(true);
    expect(ktpSubmitSchema.safeParse({ path: "ktp/a/b.jpg", consent: false }).success).toBe(false);
    expect(ktpSubmitSchema.safeParse({ path: "ktp/a/b.jpg" }).success).toBe(false);
  });
  it("ADM-05: rationale required, ≥ 10 chars after trimming", () => {
    expect(
      verificationDecisionSchema.safeParse({ decision: "approve", rationale: "Data KTP cocok" })
        .success,
    ).toBe(true);
    expect(
      verificationDecisionSchema.safeParse({ decision: "reject", rationale: "   pendek   " })
        .success,
    ).toBe(false);
    expect(verificationDecisionSchema.safeParse({ decision: "approve" }).success).toBe(false);
  });
});
