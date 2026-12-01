import "server-only";
import { must } from "@/lib/server/db";
import type { Db } from "@/lib/server/auth";

export type Campus = { id: string; name: string; shortName: string };

/** REF-01 — campus/faculty points used for distance. */
export async function listCampuses(db: Db): Promise<Campus[]> {
  const rows = must(await db.from("campuses").select("id, name, short_name").order("name"));
  return rows.map((c) => ({ id: c.id, name: c.name, shortName: c.short_name }));
}
