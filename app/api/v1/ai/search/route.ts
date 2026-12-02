import { aiSearchSchema } from "@/lib/contracts/ai";
import { openRouter } from "@/lib/server/adapters/openrouter";
import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { aiSearch } from "@/lib/server/services/ai";

// OI-9 (Vercel Hobby: 300 s per function). Worst case is two model calls at 20 s each
// (openrouter.ts TIMEOUT_MS) plus the database; 60 s caps a stuck request well inside the plan.
export const maxDuration = 60;

/** AI-01 — natural-language search with clarifying follow-ups (Public·RL, grounded). */
export const POST = withApi(async (req: Request) => {
  const input = aiSearchSchema.parse(await req.json());
  const res = Response.json(await aiSearch(req, adminDb(), openRouter(), input));
  res.headers.set("Cache-Control", "no-store");
  return res;
});
