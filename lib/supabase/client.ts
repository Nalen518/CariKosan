import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";

/**
 * Browser client. Per API_Contract.md §1.2 use it ONLY for: auth, Realtime
 * subscriptions, and uploadToSignedUrl. All other data goes through /api/v1.
 */
export function createClient() {
  const env = publicEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
