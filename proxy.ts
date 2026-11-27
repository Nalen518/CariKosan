import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 renamed middleware.ts -> proxy.ts. Session refresh only; role checks
// happen in each Route Handler / layout (Proxy must not be the only auth gate).
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip static assets, images and the internal job endpoints (they use CRON_SECRET, not cookies).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/v1/internal|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
