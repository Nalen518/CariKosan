import { requestClient } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { withApi } from "@/lib/server/http";

/** REF-01 — campus/faculty points used for distance. */
export const GET = withApi(async (req: Request) => {
  const { db } = await requestClient(req);
  const rows = must(await db.from("campuses").select("id, name, short_name").order("name"));
  return Response.json({
    data: rows.map((c) => ({ id: c.id, name: c.name, shortName: c.short_name })),
  });
});
