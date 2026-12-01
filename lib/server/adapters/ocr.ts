import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env";

// Client for the OCR microservice (API_Contract.md §7). Never log what it returns (NFR-SEC-04).

/** §7: the Next.js side gives up after 30 s and treats it as ocrStatus = "failed". */
export const OCR_TIMEOUT_MS = 30_000;

const score = z.number().min(0).max(1);
const ocrResponseSchema = z.object({
  requestId: z.string(),
  fields: z.object({
    nik: z
      .string()
      .regex(/^\d{16}$/)
      .nullable(),
    name: z.string().min(1).max(200).nullable(),
    dob: z.iso.date().nullable(),
  }),
  confidence: z.object({ overall: score, nik: score, name: score, dob: score }),
  rawTextLines: z.number().int().nonnegative(),
  engine: z.string(),
});
export type OcrResult = z.infer<typeof ocrResponseSchema>;

/**
 * Asks the OCR service to read a KTP via a 60-second signed URL. Returns null on any failure
 * (down, timeout, non-200, malformed answer): OCR never blocks a submission (FR-VER-03, NFR-REL-03).
 */
export async function extractKtp(imageUrl: string, requestId: string): Promise<OcrResult | null> {
  const env = serverEnv();
  try {
    const res = await fetch(new URL("/v1/ktp/extract", env.OCR_SERVICE_URL), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OCR_SERVICE_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ imageUrl, requestId }),
      signal: AbortSignal.timeout(OCR_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn("ocr non-200", { requestId, status: res.status });
      return null;
    }
    const parsed = ocrResponseSchema.safeParse(await res.json());
    if (!parsed.success || parsed.data.requestId !== requestId) {
      console.warn("ocr malformed response", { requestId });
      return null;
    }
    return parsed.data;
  } catch (err) {
    console.warn("ocr unavailable", { requestId, error: (err as Error).name });
    return null;
  }
}
