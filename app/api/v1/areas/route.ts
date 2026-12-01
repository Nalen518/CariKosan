import { requestClient } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { withApi } from "@/lib/server/http";

/** REF-02 — allowed area values for filters and listing forms. */
export const GET = withApi(async (req: Request) => {
  const { db } = await requestClient(req);
  const rows = must(await db.from("areas").select("id, name").order("name"));
  return Response.json({ data: rows });
});
