import { aiCompareSchema } from "@/lib/contracts/ai";
import { openRouter } from "@/lib/server/adapters/openrouter";
import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { aiCompare } from "@/lib/server/services/ai";

// OI-9 (Vercel Hobby: 300 s per function). Worst case is two model calls at 20 s each
// (openrouter.ts TIMEOUT_MS) plus the database; 60 s caps a stuck request well inside the plan.
export const maxDuration = 60;

/** AI-02 — comparison of 2–3 active listings + follow-up questions (Public·RL, grounded). */
export const POST = withApi(async (req: Request) => {
  const input = aiCompareSchema.parse(await req.json());
  const res = Response.json(await aiCompare(req, adminDb(), openRouter(), input));
  res.headers.set("Cache-Control", "no-store");
  return res;
});
