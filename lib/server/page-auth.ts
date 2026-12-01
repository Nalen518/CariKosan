import "server-only";
import { redirect } from "next/navigation";
import { must } from "@/lib/server/db";
import { sessionDb, type Caller, type Profile } from "@/lib/server/auth";
import { signInHref } from "@/lib/safe-next";

// Server Components (RSC → services, IA v2 §1) need the same caller the Route Handlers use. These
// read the session cookie, so call them inside <Suspense> (Cache Components).

/** The signed-in user for a Server Component, or null for a guest. */
export async function sessionCaller(): Promise<Caller | null> {
  const db = await sessionDb();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  const profile = must(await db.from("profiles").select("*").eq("id", data.user.id).maybeSingle());
  if (!profile || profile.deleted_at || profile.status === "suspended") return null;
  return { userId: data.user.id, email: data.user.email ?? null, profile, db };
}

/** Where each role lands when it opens a page meant for another role. */
const HOME: Record<Profile["role"], string> = {
  tenant: "/akun/tersimpan",
  owner: "/pemilik/listing",
  admin: "/admin/moderasi",
};

/**
 * Member page gate: guests go to sign-in (and come back, FR-AUTH-06), Google sign-ups without a
 * role go to the role screen (ME-03), other roles go to their own home.
 */
export async function requirePageCaller(
  path: string,
  ...roles: Profile["role"][]
): Promise<Caller> {
  const caller = await sessionCaller();
  if (!caller) redirect(signInHref(path));
  if (!caller.profile.role_chosen) redirect(signInHref(path, "peran"));
  if (roles.length && !roles.includes(caller.profile.role)) redirect(HOME[caller.profile.role]);
  return caller;
}
