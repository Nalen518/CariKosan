import "server-only";
import type { Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";

/** Defaults from API_Contract.md §1.9 (tunable, see SRD Open Items). */
export const RATE_LIMITS = {
  aiGuest: { windowSeconds: 10 * 60, max: 10 }, // per anon session + hashed IP
  // The session id comes from the browser, so a script can send a new one on every call. This
  // second limit counts every guest call from one hashed IP (security audit, issue #5).
  aiGuestIp: { windowSeconds: 10 * 60, max: 30 },
  aiUser: { windowSeconds: 10 * 60, max: 30 },
  inquiryMessages: { windowSeconds: 60, max: 30 },
  reports: { windowSeconds: 24 * 60 * 60, max: 10 },
} as const;

/** Counts one hit; throws 429 RATE_LIMITED with Retry-After when over the limit. */
export async function rateLimit(
  admin: Db,
  key: string,
  limit: { windowSeconds: number; max: number },
): Promise<void> {
  const retry = must(
    await admin.rpc("hit_rate_limit", {
      p_key: key,
      p_window_seconds: limit.windowSeconds,
      p_max: limit.max,
    }),
  );
  if (retry > 0) {
    throw new ApiError(429, "RATE_LIMITED", "too many requests", undefined, {
      "Retry-After": String(retry),
    });
  }
}
