import "server-only";
import { connection } from "next/server";
import { createClient as createJsClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { ApiError } from "@/lib/server/http";
import { must } from "@/lib/server/db";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Tables } from "@/lib/supabase/database.types";

export type Db = SupabaseClient<Database>;
export type Profile = Tables<"profiles">;

/** The logged-in caller of a Route Handler. `db` is RLS-bound to this user. */
export type Caller = {
  userId: string;
  email: string | null;
  profile: Profile;
  db: Db;
};

function bearerToken(req: Request): string | null {
  const h = req.headers.get("authorization");
  const m = h?.match(/^Bearer\s+(.+)$/i);
  return m ? m[1]!.trim() : null;
}

/**
 * Session client for this request (API_Contract.md §1.3): the cookie session by default, or
 * `Authorization: Bearer <access token>` for non-browser clients. RLS applies either way.
 */
export async function requestClient(req: Request): Promise<{ db: Db; token: string | null }> {
  const token = bearerToken(req);
  if (token) {
    const env = publicEnv();
    const db = createJsClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    return { db, token };
  }
  return { db: (await createSessionClient()) as unknown as Db, token: null };
}

/** Session client for Server Components (RSC → services, IA v2 §1). RLS applies as the visitor. */
export async function sessionDb(): Promise<Db> {
  // Request-time only: the Supabase client checks token expiry with the current time, which Cache
  // Components rejects during prerendering.
  await connection();
  return (await createSessionClient()) as unknown as Db;
}

/** Typed service-role client. Bypasses RLS: only where the contract allows (§1.2), after role checks. */
export function adminDb(): Db {
  return createAdminClient() as unknown as Db;
}

/** The caller, or null for a guest. Never trusts a role sent by the client (NFR-SEC-02). */
export async function getCaller(req: Request): Promise<Caller | null> {
  const { db, token } = await requestClient(req);
  // getUser() validates the token with Supabase Auth (getSession() alone would trust the cookie).
  const { data, error } = token ? await db.auth.getUser(token) : await db.auth.getUser();
  if (error || !data.user) return null;

  const profile = must(await db.from("profiles").select("*").eq("id", data.user.id).maybeSingle());
  if (!profile || profile.deleted_at) return null;
  return { userId: data.user.id, email: data.user.email ?? null, profile, db };
}

/** `Auth` access level (§1.4): logged in and not suspended. */
export async function requireAuth(req: Request): Promise<Caller> {
  const caller = await getCaller(req);
  if (!caller) throw new ApiError(401, "UNAUTHENTICATED");
  // Suspended users are banned in Supabase Auth; this covers a token issued before the ban.
  if (caller.profile.status === "suspended") throw new ApiError(401, "UNAUTHENTICATED");
  return caller;
}

/**
 * `Tenant` / `Owner` / `Admin` access levels (§1.4). A Google sign-up that has not picked a role
 * yet (ME-03) cannot use role-gated endpoints.
 */
export function requireRole(caller: Caller, ...roles: Profile["role"][]): void {
  if (!caller.profile.role_chosen) throw new ApiError(403, "FORBIDDEN", "role not chosen yet");
  if (!roles.includes(caller.profile.role)) throw new ApiError(403, "FORBIDDEN");
}

/**
 * D-2 / BR-06: `restricted` users can browse but not use AI search, chat, booking, reviews or
 * reports (§1.4).
 */
export function requireCanWrite(caller: Caller): void {
  if (caller.profile.status === "restricted") throw new ApiError(403, "ACCOUNT_RESTRICTED");
}
