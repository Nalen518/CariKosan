import { seasonalBanner } from "@/lib/config/site";
import { withApi } from "@/lib/server/http";
import { connection } from "next/server";

/** REF-03 — seasonal availability banner `{ active, message, until }` (D-4: from config). */
export const GET = withApi(async () => {
  await connection(); // depends on today's date: never prerender
  return Response.json(seasonalBanner());
});
