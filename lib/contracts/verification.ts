import { z } from "zod";
import { paginationQuery } from "@/lib/contracts/common";

// VER-01…03 (API_Contract.md §3.11) and ADM-03…05 (§3.13).

/** KTP photo: JPEG/PNG, ≤ 5 MB (FR-VER-01, OI-11). Value = file extension. */
export const KTP_TYPES = { "image/jpeg": "jpg", "image/png": "png" } as const;
export const MAX_KTP_BYTES = 5 * 1024 * 1024;

/** OI-2: overall OCR confidence below this → `low_confidence` (default 0.80 until decided). */
export const OCR_CONFIDENCE_THRESHOLD = 0.8;

/**
 * NFR-PRIV-01: the purpose the owner agrees to with `consent: true`. Stored with the submission
 * together with the time of consent.
 */
export const KTP_CONSENT_TEXT =
  "Saya setuju foto KTP saya hanya dipakai untuk verifikasi identitas pemilik di CariKosan. " +
  "Foto KTP serta NIK, nama, dan tanggal lahir dihapus segera setelah admin memutuskan.";

export const ktpUploadSchema = z
  .object({
    contentType: z.enum(Object.keys(KTP_TYPES) as [keyof typeof KTP_TYPES]),
    sizeBytes: z.number().int().positive().max(MAX_KTP_BYTES, "max 5 MB"),
  })
  .strict();
export type KtpUpload = z.infer<typeof ktpUploadSchema>;

export const ktpSubmitSchema = z
  .object({
    path: z.string().min(1).max(200),
    consent: z.literal(true, "consent must be true"),
  })
  .strict();
export type KtpSubmit = z.infer<typeof ktpSubmitSchema>;

export const VERIFICATION_STATUSES = ["none", "pending_review", "approved", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export type OcrStatus = "ok" | "low_confidence" | "failed";

/** VER-03 */
export type VerificationState = {
  status: VerificationStatus;
  submittedAt: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
};

// --- Admin (ADM-03…05) -------------------------------------------------------

export const adminVerificationsQuerySchema = paginationQuery.extend({
  status: z.enum(["pending_review", "approved", "rejected"]).default("pending_review"),
});

/** ADM-03 queue item. No KTP fields here: those are only in ADM-04 (FR-VER-07). */
export type AdminVerificationItem = {
  id: string;
  owner: { id: string; displayName: string | null };
  status: "pending_review" | "approved" | "rejected";
  ocrStatus: OcrStatus | null;
  submittedAt: string;
  decidedAt: string | null;
};

export type OcrConfidence = { overall: number; nik: number; name: number; dob: number };

/** ADM-04 */
export type AdminVerificationDetail = {
  id: string;
  owner: { id: string; displayName: string | null; email: string | null };
  status: "pending_review" | "approved" | "rejected";
  submittedAt: string;
  ocrStatus: OcrStatus | null;
  fields: { nik: string | null; name: string | null; dob: string | null };
  confidence: OcrConfidence | null;
  /** Signed URL, expires in ≤ 300 s; null once the KTP has been deleted after the decision. */
  imageUrl: string | null;
  decidedAt: string | null;
  rationale: string | null;
};

export const verificationDecisionSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    rationale: z.string().trim().min(10, "required, at least 10 characters").max(1000),
  })
  .strict();
export type VerificationDecision = z.infer<typeof verificationDecisionSchema>;

/** The object key VER-01 hands out: `ktp/{userId}/{uuid}.{jpg|png}` (server-generated, NFR-SEC-08). */
export function isOwnKtpPath(path: string, userId: string): boolean {
  const m = path.match(/^ktp\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(jpg|png)$/);
  return Boolean(m && m[1] === userId && z.uuid().safeParse(m[2]).success);
}

/** VER-02 step 4: `failed` when OCR did not answer, `low_confidence` below the threshold (OI-2). */
export function ocrStatusOf(
  overall: number | null | undefined,
  threshold = OCR_CONFIDENCE_THRESHOLD,
): OcrStatus {
  if (overall === null || overall === undefined || !Number.isFinite(overall)) return "failed";
  return overall < threshold ? "low_confidence" : "ok";
}
