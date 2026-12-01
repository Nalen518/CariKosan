import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/server/http";

/** A UUID path segment; anything else is simply "not found" (§1.7). */
export function uuidParam(value: string): string {
  if (!z.uuid().safeParse(value).success) throw new ApiError(404, "NOT_FOUND");
  return value;
}

/** URLSearchParams → plain object for Zod (last value wins). */
export function queryOf(req: Request): Record<string, string> {
  return Object.fromEntries(new URL(req.url).searchParams);
}
