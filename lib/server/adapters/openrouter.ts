import "server-only";
import { serverEnv } from "@/lib/env";

// OpenRouter chat completions with one forced tool call (API_Contract.md §3.5: the model must
// support tool calling). The model is configuration, not code (NFR-MNT-05, OI-1).

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
/** Per call; AI-01 makes at most two calls and should answer in ≤ 8 s at p95 (NFR-PERF-02). */
const TIMEOUT_MS = 20_000;

export type LlmMessage = { role: "system" | "user" | "assistant"; content: string };
export type LlmTool = { name: string; description: string; parameters: Record<string, unknown> };

/** Thrown for any upstream failure; Route Handlers turn it into 503 AI_UNAVAILABLE. */
export class LlmUnavailable extends Error {}

/** The seam AI services depend on, so tests can swap in a fake model. */
export type Llm = {
  model: string;
  callTool(messages: LlmMessage[], tool: LlmTool): Promise<unknown>;
};

export function openRouter(): Llm {
  const env = serverEnv();
  return {
    model: env.OPENROUTER_MODEL,
    async callTool(messages, tool) {
      let res: Response;
      try {
        res = await fetch(ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: env.OPENROUTER_MODEL,
            messages,
            tools: [{ type: "function", function: tool }],
            tool_choice: { type: "function", function: { name: tool.name } },
            // No `temperature`: reasoning models (e.g. GPT-5.x) reject it, and with
            // require_parameters that leaves no provider at all (404 from OpenRouter).
            // C-6: only providers that do not store or train on the data.
            provider: { data_collection: "deny", require_parameters: true },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        });
      } catch (err) {
        throw new LlmUnavailable((err as Error).name);
      }
      if (!res.ok) throw new LlmUnavailable(`status ${res.status}`);
      const body = (await res.json().catch(() => null)) as {
        choices?: {
          message?: { tool_calls?: { function?: { name?: string; arguments?: string } }[] };
        }[];
      } | null;
      const call = body?.choices?.[0]?.message?.tool_calls?.find(
        (c) => c.function?.name === tool.name,
      );
      if (!call?.function?.arguments) throw new LlmUnavailable("no tool call");
      try {
        return JSON.parse(call.function.arguments) as unknown;
      } catch {
        throw new LlmUnavailable("bad tool arguments");
      }
    },
  };
}
