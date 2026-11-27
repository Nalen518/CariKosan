import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
const { ApiError, withApi } = await import("./http");

describe("withApi", () => {
  it("passes successful responses through", async () => {
    const res = await withApi(async () => Response.json({ ok: true }))();
    expect(res.status).toBe(200);
  });

  it("maps ApiError to problem+json with its status and code", async () => {
    const res = await withApi(async () => {
      throw new ApiError(409, "SLOT_TAKEN", "Slot is no longer free");
    })();
    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({
      status: 409,
      code: "SLOT_TAKEN",
      detail: "Slot is no longer free",
    });
  });

  it("maps ZodError to 422 VALIDATION_FAILED with field paths", async () => {
    const res = await withApi(async () => {
      z.object({ price: z.object({ rent: z.number().positive() }) }).parse({ price: { rent: 0 } });
      return Response.json({});
    })();
    const body = await res.json();
    expect(res.status).toBe(422);
    expect(body.code).toBe("VALIDATION_FAILED");
    expect(body.errors[0].field).toBe("price.rent");
  });

  it("passes Retry-After for rate limits", async () => {
    const res = await withApi(async () => {
      throw new ApiError(429, "RATE_LIMITED", undefined, undefined, { "Retry-After": "60" });
    })();
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
  });

  it("hides unknown errors behind a 500", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await withApi(async () => {
      throw new Error("db password is hunter2");
    })();
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("hunter2");
    spy.mockRestore();
  });
});
