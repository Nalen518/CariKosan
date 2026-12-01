import { paginationQuery } from "@/lib/contracts/common";
import { boolParam } from "@/lib/contracts/listings";

// NTF-01…03 (API_Contract.md §3.12).

export const NOTIFICATION_TYPES = [
  "viewing_requested",
  "viewing_confirmed",
  "viewing_cancelled",
  "viewing_reschedule_proposed",
  "viewing_reminder",
  "viewing_unconfirmed_24h",
  "inquiry_message",
  "report_resolved",
  "listing_moderated",
  "verification_decided",
  "review_published",
  "account_warned",
  "account_status_changed",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export const notificationsQuerySchema = paginationQuery.extend({
  unreadOnly: boolParam.optional(),
});
