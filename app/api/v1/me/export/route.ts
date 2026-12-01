import { requireAuth } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { exportMe } from "@/lib/server/services/me";

/** ME-04 — download my personal data as a JSON attachment (FR-AUTH-07). */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  const data = await exportMe(caller);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="carikosan-data-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
