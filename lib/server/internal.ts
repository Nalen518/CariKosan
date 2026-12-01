import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { ApiError } from "@/lib/server/http";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** `Internal` access level (API_Contract.md §1.4): `Authorization: Bearer ${CRON_SECRET}`. */
export function requireInternal(req: Request): void {
  const header = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${serverEnv().CRON_SECRET}`;
  // Hash first so the comparison is constant-time whatever the header length.
  if (!timingSafeEqual(digest(header), digest(expected))) {
    throw new ApiError(401, "UNAUTHENTICATED");
  }
}
