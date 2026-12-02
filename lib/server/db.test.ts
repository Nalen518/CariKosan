import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { dbError, must } = await import("@/lib/server/db");

describe("dbError", () => {
  it("maps SQL guard codes to the contract status", () => {
    const e = dbError({
      code: "P0001",
      message: "INVALID_STATE",
      details: "draft -> active not allowed",
    });
    expect([e.status, e.code, e.message]).toEqual([
      409,
      "INVALID_STATE",
      "draft -> active not allowed",
    ]);
    expect(dbError({ code: "P0001", message: "NOT_ELIGIBLE" }).status).toBe(422);
    expect(dbError({ code: "P0001", message: "UNAUTHENTICATED" }).status).toBe(401);
  });

  it("hides the detail when it only repeats the code", () => {
    expect(dbError({ code: "P0001", message: "FORBIDDEN", details: "FORBIDDEN" }).message).toBe(
      "FORBIDDEN",
    );
  });

  it("maps a malformed or expired bearer token to 401, not 500", () => {
    expect(dbError({ code: "PGRST301", message: "Expected 3 parts in JWT; got 1" }).status).toBe(
      401,
    );
    expect(dbError({ code: "PGRST303", message: "JWT expired" }).code).toBe("UNAUTHENTICATED");
  });

  it("maps RLS/grant denials to 403", () => {
    expect(dbError({ code: "42501" }).code).toBe("FORBIDDEN");
  });

  it("lets the caller name the unique-violation code", () => {
    expect(dbError({ code: "23505" }, { uniqueViolation: "SLOT_TAKEN" }).code).toBe("SLOT_TAKEN");
    expect(dbError({ code: "23505" }).status).toBe(409);
  });

  it("maps constraint violations to 422 and unknown errors to 500", () => {
    expect(dbError({ code: "23514" }).status).toBe(422);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(dbError({ code: "XX000", message: "boom" }).status).toBe(500);
    expect(dbError({ code: "P0001", message: "SOMETHING_ELSE" }).status).toBe(500);
  });

  it("must() unwraps data or throws", () => {
    expect(must({ data: 1, error: null })).toBe(1);
    expect(() => must({ data: null, error: { code: "42501" } })).toThrow("FORBIDDEN");
  });
});
