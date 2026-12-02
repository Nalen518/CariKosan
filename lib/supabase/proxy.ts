import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";

/** Member-only sections (tenant, owner console, admin console). */
const PROTECTED = /^\/(akun|pemilik|admin|beranda)(\/|$)/;

/** Refreshes the Supabase session cookie on every matched request. Called from /proxy.ts. */
export async function updateSession(request: NextRequest) {
  const env = publicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Must run before any route logic: it revalidates and, if needed, rotates the token.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Optimistic redirect (IA v2 §1): signed-out visitors of member areas go to sign-in and come back
  // afterwards (FR-AUTH-06). Role checks still happen server-side in layouts and Route Handlers.
  const { pathname, search } = request.nextUrl;
  if (!user && PROTECTED.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/masuk";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}
