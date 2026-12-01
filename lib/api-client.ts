// Browser side of the API-first data path (API_Contract.md §1.2, IA v2 "apiClient"): fetch + problem+json.
import type { Problem } from "@/lib/contracts/common";

export class ApiProblem extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.detail ?? problem.title);
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  const body = (await res.json().catch(() => null)) as Problem | null;
  throw new ApiProblem(
    body ?? { type: "about:blank", title: res.statusText, status: res.status, code: "HTTP_ERROR" },
  );
}

/** GET /api/v1{path}?{query} */
export async function apiGet<T>(
  path: string,
  query?: Record<string, string>,
  init?: RequestInit,
): Promise<T> {
  const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query)}` : "";
  return parse<T>(await fetch(`/api/v1${path}${qs}`, { ...init, credentials: "same-origin" }));
}

/** POST/PUT/PATCH/DELETE /api/v1{path} with an optional JSON body. */
export async function apiSend<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  return parse<T>(
    await fetch(`/api/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: { ...(body !== undefined && { "Content-Type": "application/json" }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export const apiPost = <T = unknown>(
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) => apiSend<T>("POST", path, body, headers);
