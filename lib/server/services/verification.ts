import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import {
  KTP_CONSENT_TEXT,
  KTP_TYPES,
  isOwnKtpPath,
  ocrStatusOf,
  type AdminVerificationDetail,
  type AdminVerificationItem,
  type KtpUpload,
  type OcrConfidence,
  type OcrStatus,
  type VerificationDecision,
  type VerificationState,
} from "@/lib/contracts/verification";
import { serverEnv } from "@/lib/env";
import { extractKtp } from "@/lib/server/adapters/ocr";
import { writeAudit } from "@/lib/server/audit";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";

// F6 owner verification (SRD §4.8; API_Contract.md §3.11, §3.13, §7).
// KTP objects and OCR fields are only touched with the service role, after the role check.

const BUCKET = "ktp";
/** Supabase signed upload URLs are valid for 2 hours. */
const UPLOAD_URL_TTL_MS = 2 * 60 * 60 * 1000;
/** NFR-SEC-03: ≤ 60 s for the OCR service, ≤ 5 min for the admin. */
const OCR_READ_URL_TTL_S = 60;
const ADMIN_READ_URL_TTL_S = 300;

type VerificationRow = {
  status: "pending_review" | "approved" | "rejected";
  submitted_at: string;
  decided_at: string | null;
  rationale: string | null;
};

/** The owner's latest submission (RLS: own rows, status columns only). */
async function latest(caller: Caller): Promise<VerificationRow | null> {
  return must(
    await caller.db
      .from("owner_verifications")
      .select("status, submitted_at, decided_at, rationale")
      .eq("owner_id", caller.userId)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
}

/** FR-VER-08: one-time; a new upload is allowed only with no submission yet or after a rejection. */
function assertCanSubmit(caller: Caller, row: VerificationRow | null): void {
  if (caller.profile.verified || row?.status === "approved") {
    throw new ApiError(409, "INVALID_STATE", "already verified");
  }
  if (row?.status === "pending_review") {
    throw new ApiError(409, "INVALID_STATE", "a verification is already waiting for review");
  }
}

/** VER-01: signed upload URL into the private `ktp` bucket, server-generated name (NFR-SEC-08). */
export async function ktpUploadUrl(caller: Caller, admin: Db, input: KtpUpload) {
  assertCanSubmit(caller, await latest(caller));
  const path = `ktp/${caller.userId}/${crypto.randomUUID()}.${KTP_TYPES[input.contentType]}`;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw new ApiError(500, "INTERNAL_ERROR");
  return {
    path,
    signedUrl: data.signedUrl,
    token: data.token,
    expiresAt: new Date(Date.now() + UPLOAD_URL_TTL_MS).toISOString(),
  };
}

/**
 * VER-02: object check → OCR (§7) → encrypted store → admin queue. OCR failure or low confidence
 * never rejects: it is saved with that ocrStatus and still queued (FR-VER-03, NFR-REL-03).
 */
export async function submitKtp(
  caller: Caller,
  admin: Db,
  path: string,
): Promise<{ status: "pending_review"; ocrStatus: OcrStatus }> {
  assertCanSubmit(caller, await latest(caller));
  if (!isOwnKtpPath(path, caller.userId)) {
    throw new ApiError(422, "VALIDATION_FAILED", "path does not belong to you", [
      { field: "path", message: "use the path returned by POST /verification/ktp/upload-url" },
    ]);
  }
  const exists = await admin.storage.from(BUCKET).exists(path);
  if (!exists.data) {
    throw new ApiError(422, "VALIDATION_FAILED", "file not uploaded", [
      { field: "path", message: "file not uploaded" },
    ]);
  }

  const signed = await admin.storage.from(BUCKET).createSignedUrl(path, OCR_READ_URL_TTL_S);
  const ocr = signed.data ? await extractKtp(signed.data.signedUrl, crypto.randomUUID()) : null;
  const ocrStatus = ocrStatusOf(ocr?.confidence.overall);

  must(
    await admin.rpc("submit_verification", {
      p_owner: caller.userId,
      p_path: path,
      p_consent_text: KTP_CONSENT_TEXT,
      p_nik: ocr?.fields.nik ?? undefined,
      p_name: ocr?.fields.name ?? undefined,
      p_dob: ocr?.fields.dob ?? undefined,
      p_confidence: ocr ? ocr.confidence : undefined,
      p_ocr_status: ocrStatus,
      p_key: serverEnv().KTP_ENCRYPTION_KEY,
    }),
    // A second submit racing this one hits the one-pending-per-owner index.
    { uniqueViolation: "INVALID_STATE" },
  );
  return { status: "pending_review", ocrStatus };
}

/** VER-03: status only. NIK/name/DOB are never returned here (FR-VER-07). */
export async function verificationStatus(caller: Caller): Promise<VerificationState> {
  const row = await latest(caller);
  if (!row) {
    return { status: "none", submittedAt: null, decidedAt: null, rejectionReason: null };
  }
  return {
    status: row.status,
    submittedAt: row.submitted_at,
    decidedAt: row.decided_at,
    rejectionReason: row.status === "rejected" ? row.rationale : null,
  };
}

// ---------------------------------------------------------------------------
// Admin (ADM-03…05)
// ---------------------------------------------------------------------------

async function displayNames(admin: Db, ids: string[]): Promise<Map<string, string | null>> {
  if (!ids.length) return new Map();
  const rows = must(await admin.from("profile_cards").select("id, display_name").in("id", ids));
  return new Map(rows.map((r) => [r.id!, r.display_name]));
}

/** ADM-03: queue by status, oldest first (FR-MOD-05); `total` is the queue count. */
export async function adminVerifications(
  admin: Db,
  status: AdminVerificationItem["status"],
  page: number,
  pageSize: number,
): Promise<Paginated<AdminVerificationItem>> {
  const from = (page - 1) * pageSize;
  const res = await admin
    .from("owner_verifications")
    .select("id, owner_id, status, ocr_status, submitted_at, decided_at", { count: "exact" })
    .eq("status", status)
    .order("submitted_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, from + pageSize - 1);
  const rows = must(res);
  const names = await displayNames(admin, [...new Set(rows.map((r) => r.owner_id))]);
  return {
    data: rows.map((r) => ({
      id: r.id,
      owner: { id: r.owner_id, displayName: names.get(r.owner_id) ?? null },
      status: r.status,
      ocrStatus: r.ocr_status,
      submittedAt: r.submitted_at,
      decidedAt: r.decided_at,
    })),
    page,
    pageSize,
    total: res.count ?? 0,
  };
}

/** ADM-04: OCR fields + confidence + 5-minute signed image URL. Every call is audited. */
export async function adminVerificationDetail(
  caller: Caller,
  admin: Db,
  id: string,
): Promise<AdminVerificationDetail> {
  const row = must(
    await admin
      .from("owner_verifications")
      .select(
        "id, owner_id, status, storage_path, confidence, ocr_status, submitted_at, decided_at, rationale",
      )
      .eq("id", id)
      .maybeSingle(),
  );
  if (!row) throw new ApiError(404, "NOT_FOUND");

  const [fieldsRes, names, authUser, signed] = await Promise.all([
    admin.rpc("verification_fields", { p_id: id, p_key: serverEnv().KTP_ENCRYPTION_KEY }),
    displayNames(admin, [row.owner_id]),
    admin.auth.admin.getUserById(row.owner_id),
    row.storage_path
      ? admin.storage.from(BUCKET).createSignedUrl(row.storage_path, ADMIN_READ_URL_TTL_S)
      : Promise.resolve({ data: null, error: null }),
  ]);
  const fields = must(fieldsRes)[0];

  // FR-MOD-04: every view of KTP data is written to the audit trail.
  await writeAudit(admin, {
    actorId: caller.userId,
    action: "verification.viewed",
    targetType: "owner_verification",
    targetId: id,
    meta: { ownerId: row.owner_id },
  });

  return {
    id: row.id,
    owner: {
      id: row.owner_id,
      displayName: names.get(row.owner_id) ?? null,
      email: authUser.data.user?.email ?? null,
    },
    status: row.status,
    submittedAt: row.submitted_at,
    ocrStatus: row.ocr_status,
    fields: { nik: fields?.nik ?? null, name: fields?.name ?? null, dob: fields?.dob ?? null },
    confidence: (row.confidence as OcrConfidence | null) ?? null,
    imageUrl: signed.data?.signedUrl ?? null,
    decidedAt: row.decided_at,
    rationale: row.rationale,
  };
}

/**
 * ADM-05: decision, badge, audit, KTP wipe and owner notification happen in one database
 * transaction; then the KTP object is deleted from Storage (FR-VER-05). If that delete fails the
 * object is unreferenced and JOB-03 removes it.
 */
export async function decideVerification(
  caller: Caller,
  admin: Db,
  id: string,
  input: VerificationDecision,
): Promise<VerificationState & { id: string }> {
  const rows = must(
    await admin.rpc("decide_verification", {
      p_id: id,
      p_admin: caller.userId,
      p_decision: input.decision,
      p_rationale: input.rationale,
    }),
  );
  const path = rows[0]?.storage_path;
  if (path) {
    const { error } = await admin.storage.from(BUCKET).remove([path]);
    if (error) console.error("ktp delete failed; JOB-03 will sweep it", { verificationId: id });
  }
  const row = must(
    await admin
      .from("owner_verifications")
      .select("status, submitted_at, decided_at, rationale")
      .eq("id", id)
      .single(),
  );
  return {
    id,
    status: row.status,
    submittedAt: row.submitted_at,
    decidedAt: row.decided_at,
    rejectionReason: row.status === "rejected" ? row.rationale : null,
  };
}
