import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ OPENROUTER_API_KEY: "test-key", OPENROUTER_MODEL: "test/model" }),
}));
const { openRouter, LlmUnavailable } = await import("@/lib/server/adapters/openrouter");

const tool = { name: "write_reply", description: "d", parameters: { type: "object" } };
const reply = (body: unknown, status = 200) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("OpenRouter adapter", () => {
  it("forces the tool, denies data collection, returns parsed arguments", async () => {
    const fetchMock = reply({
      choices: [
        {
          message: {
            tool_calls: [{ function: { name: "write_reply", arguments: '{"reply":"hai"}' } }],
          },
        },
      ],
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(openRouter().callTool([{ role: "user", content: "x" }], tool)).resolves.toEqual({
      reply: "hai",
    });
    const sent = JSON.parse(fetchMock.mock.calls[0]![1].body as string);
    expect(sent.model).toBe("test/model");
    expect(sent.tool_choice).toEqual({ type: "function", function: { name: "write_reply" } });
    expect(sent.provider.data_collection).toBe("deny");
  });
  it.each([
    ["non-200", reply({ error: "bad model" }, 400)],
    ["no tool call", reply({ choices: [{ message: { content: "plain text" } }] })],
    [
      "bad JSON args",
      reply({
        choices: [
          { message: { tool_calls: [{ function: { name: "write_reply", arguments: "{" } }] } },
        ],
      }),
    ],
    ["network error", vi.fn().mockRejectedValue(new TypeError("fetch failed"))],
  ])("%s → LlmUnavailable", async (_, f) => {
    vi.stubGlobal("fetch", f);
    await expect(openRouter().callTool([], tool)).rejects.toBeInstanceOf(LlmUnavailable);
  });
});
