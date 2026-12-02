import "server-only";
import { ApiError } from "@/lib/server/http";

/** The parts of a PostgrestError / Supabase error we use. */
export type DbError = { code?: string; message?: string; details?: string | null };

// Codes raised by the SQL guards (private.raise_code) → HTTP status (API_Contract.md §1.7).
const GUARD_STATUS: Record<string, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  ACCOUNT_RESTRICTED: 403,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  SLOT_TAKEN: 409,
  ALREADY_REVIEWED: 409,
  VALIDATION_FAILED: 422,
  NOT_ELIGIBLE: 422,
};

/**
 * Maps a database error to an ApiError. `uniqueViolation` names the contract code for a
 * unique-constraint clash (e.g. SLOT_TAKEN, ALREADY_REVIEWED).
 */
export function dbError(err: DbError, opts: { uniqueViolation?: string } = {}): ApiError {
  const code = err.code ?? "";
  if (code === "P0001" && err.message && err.message in GUARD_STATUS) {
    const detail = err.details && err.details !== err.message ? err.details : undefined;
    return new ApiError(GUARD_STATUS[err.message]!, err.message, detail);
  }
  if (code === "42501") return new ApiError(403, "FORBIDDEN"); // RLS / grant denied
  if (code === "23505") return new ApiError(409, opts.uniqueViolation ?? "CONFLICT");
  if (["23514", "23502", "22P02", "23503", "22001", "22007", "22008"].includes(code)) {
    return new ApiError(422, "VALIDATION_FAILED", "invalid value");
  }
  if (code === "PGRST116") return new ApiError(404, "NOT_FOUND"); // .single() found no row
  // PostgREST JWT errors (malformed or expired bearer token): the caller is not signed in.
  if (code === "PGRST301" || code === "PGRST303") return new ApiError(401, "UNAUTHENTICATED");
  // Unknown: log without user data and return a generic 500 (NFR-MNT-04).
  console.error("db error", { code, message: err.message });
  return new ApiError(500, "INTERNAL_ERROR");
}

/**
 * Unwraps a supabase-js result (`{ data, error: null } | { data: null, error }`), or throws the
 * mapped ApiError. On success `data` keeps its own type (null only where the query allows it).
 */
export function must<R extends { data: unknown; error: DbError | null }>(
  result: R,
  opts?: { uniqueViolation?: string },
): SuccessData<R> {
  if (result.error) throw dbError(result.error, opts);
  return result.data as SuccessData<R>;
}

/** The `data` type of the success branch of a supabase-js result union. */
type SuccessData<R> = R extends { error: null; data: infer D } ? D : never;
