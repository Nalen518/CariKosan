import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

// Supabase Auth redirect target (API_Contract.md §1.3) for the email-verification link and Google
// sign-in. Not part of /api/v1: it only turns the one-time code into the session cookie.
//
// Google sign-ups arrive without a role (roleChosen = false). If the user already picked one on the
// sign-up form (?role=), ME-03 is applied here; otherwise they go to the role screen.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const role = url.searchParams.get("role");
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/masuk?error=${reason}&next=${encodeURIComponent(next)}`, url));

  const supabase = await createClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };
  if (error) return fail("link");

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("link");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role_chosen")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profile && !profile.role_chosen) {
    if (role === "tenant" || role === "owner") {
      // ME-03, same rule as POST /api/v1/me/role (the DB function enforces "only once").
      const { error: roleError } = await supabase.rpc("choose_role", { p_role: role });
      if (!roleError) return NextResponse.redirect(new URL(next, url));
    }
    return NextResponse.redirect(
      new URL(`/masuk?mode=peran&next=${encodeURIComponent(next)}`, url),
    );
  }
  return NextResponse.redirect(new URL(next, url));
}
