import { paginationQuery } from "@/lib/contracts/common";
import { createInquirySchema } from "@/lib/contracts/inquiries";
import { adminDb, requireAuth, requireCanWrite, requireRole } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { queryOf } from "@/lib/server/params";
import { inbox, openInquiry } from "@/lib/server/services/inquiries";

/** INQ-01 — open a thread (201), or append to the existing one for that listing (200). */
export const POST = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant");
  requireCanWrite(caller);
  const input = createInquirySchema.parse(await req.json());
  const { status, body } = await openInquiry(caller, adminDb(), input);
  return Response.json(body, { status });
});

/** INQ-02 — inbox, unread first then newest. */
export const GET = withApi(async (req: Request) => {
  const caller = await requireAuth(req);
  requireRole(caller, "tenant", "owner");
  const { page, pageSize } = paginationQuery.parse(queryOf(req));
  return Response.json(await inbox(caller, page, pageSize));
});
