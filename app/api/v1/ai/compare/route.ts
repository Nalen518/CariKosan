import { aiCompareSchema } from "@/lib/contracts/ai";
import { openRouter } from "@/lib/server/adapters/openrouter";
import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { aiCompare } from "@/lib/server/services/ai";

/** AI-02 — comparison of 2–3 active listings + follow-up questions (Public·RL, grounded). */
export const POST = withApi(async (req: Request) => {
  const input = aiCompareSchema.parse(await req.json());
  const res = Response.json(await aiCompare(req, adminDb(), openRouter(), input));
  res.headers.set("Cache-Control", "no-store");
  return res;
});
