import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { Problem } from "@/lib/contracts/common";

/** Throw from services/handlers; withApi() turns it into problem+json (API_Contract.md §1.7). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    detail?: string,
    public readonly errors?: Problem["errors"],
    public readonly headers?: Record<string, string>,
  ) {
    super(detail ?? code);
  }
}

const TITLES: Record<number, string> = {
  400: "Bad request",
  401: "Unauthenticated",
  403: "Forbidden",
  404: "Not found",
  409: "Conflict",
  422: "Validation failed",
  429: "Too many requests",
  500: "Internal error",
  502: "Upstream error",
  503: "Service unavailable",
};

export function problem(
  status: number,
  code: string,
  detail?: string,
  errors?: Problem["errors"],
  headers?: Record<string, string>,
) {
  const body: Problem = {
    type: `https://carikosan.xyz/errors/${code.toLowerCase().replaceAll("_", "-")}`,
    title: TITLES[status] ?? "Error",
    status,
    code,
    ...(detail && { detail }),
    ...(errors?.length && { errors }),
  };
  return NextResponse.json(body, {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}

/** Wraps a Route Handler: maps ApiError / ZodError / unknown errors to problem+json. */
export function withApi<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof ApiError) {
        return problem(err.status, err.code, err.message, err.errors, err.headers);
      }
      if (err instanceof ZodError) {
        const errors = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
        return problem(422, "VALIDATION_FAILED", errors[0]?.message, errors);
      }
      if (err instanceof SyntaxError) {
        return problem(400, "BAD_REQUEST", "Malformed JSON body");
      }
      // Never leak internals to the client (NFR-MNT-04: log server-side with request id).
      console.error(err);
      return problem(500, "INTERNAL_ERROR");
    }
  };
}
