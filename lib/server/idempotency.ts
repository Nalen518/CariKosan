import "server-only";
import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";

const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * §1.8: an optional `Idempotency-Key` (UUID). A repeated key from the same user on the same
 * endpoint within 24 h returns the original response. Only successful responses are stored, so a
 * failed attempt can be retried with the same key.
 */
export async function idempotent(
  req: Request,
  caller: Caller,
  admin: Db,
  run: () => Promise<{ status: number; body: unknown }>,
): Promise<Response> {
  const raw = req.headers.get("idempotency-key");
  if (raw === null) {
    const { status, body } = await run();
    return Response.json(body, { status });
  }
  if (!z.uuid().safeParse(raw).success) {
    throw new ApiError(422, "VALIDATION_FAILED", "Idempotency-Key must be a UUID", [
      { field: "Idempotency-Key", message: "must be a UUID" },
    ]);
  }
  const key = raw.toLowerCase();
  const endpoint = `${req.method} ${new URL(req.url).pathname}`;

  const prior = must(
    await admin
      .from("idempotency_keys")
      .select("status_code, response, created_at")
      .eq("user_id", caller.userId)
      .eq("endpoint", endpoint)
      .eq("key", key)
      .maybeSingle(),
  );
  if (prior && Date.now() - Date.parse(prior.created_at) < WINDOW_MS) {
    return Response.json(prior.response, {
      status: prior.status_code,
      headers: { "Idempotent-Replayed": "true" },
    });
  }

  const { status, body } = await run();
  if (status >= 200 && status < 300) {
    must(
      await admin.from("idempotency_keys").upsert({
        user_id: caller.userId,
        endpoint,
        key,
        status_code: status,
        response: body as Json,
        created_at: new Date().toISOString(),
      }),
    );
  }
  return Response.json(body, { status });
}
