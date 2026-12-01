import { adminDb } from "@/lib/server/auth";
import { withApi } from "@/lib/server/http";
import { requireInternal } from "@/lib/server/internal";
import { viewingReminders } from "@/lib/server/services/jobs";

/** JOB-01 — every 15 min: 24 h / 2 h reminders for confirmed viewings. */
export const POST = withApi(async (req: Request) => {
  requireInternal(req);
  return Response.json(await viewingReminders(adminDb()));
});
