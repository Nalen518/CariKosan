import "server-only";
import { requirePageCaller } from "@/lib/server/page-auth";

/** Admin console pages: admins only (FR-AUTH-03); others go to their own home. Inside <Suspense>. */
export async function AdminGate({ path, children }: { path: string; children: React.ReactNode }) {
  await requirePageCaller(path, "admin");
  return <>{children}</>;
}
