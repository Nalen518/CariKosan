import { z } from "zod";

// INQ-01…05 (API_Contract.md §3.9).

export const MAX_MESSAGE_LENGTH = 2000;
export const MESSAGES_PAGE_SIZE = 50;

const body = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH);

/** INQ-01. `confirmContactShare` is accepted here too, as the first message gets the same check. */
export const createInquirySchema = z
  .object({
    listingId: z.uuid(),
    message: body,
    confirmContactShare: z.boolean().optional(),
  })
  .strict();

/** INQ-04. */
export const sendMessageSchema = z
  .object({ body, confirmContactShare: z.boolean().optional() })
  .strict();

export const messagesQuerySchema = z.object({
  before: z.iso.datetime({ offset: true }).optional(),
});

export type InboxItem = {
  id: string;
  listing: { id: string; title: string };
  counterpart: { id: string; displayName: string };
  lastMessage: { snippet: string; at: string } | null;
  unreadCount: number;
};

export type Message = {
  id: string;
  inquiryId: string;
  senderId: string;
  body: string;
  containsContact: boolean;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Contact-detail detection (FR-CHAT-03, D-8: warn, then allow). Shared with the client so the
// warning can show before a round-trip.
// ---------------------------------------------------------------------------

export type ContactKind = "phone" | "email" | "whatsapp" | "social";

const PATTERNS: Record<ContactKind, RegExp> = {
  // 08…, +62…, 62…, with optional spaces, dots or dashes between digit groups.
  phone: /(?<!\d)(?:\+?62|0)[\s.-]?8(?:[\s.-]?\d){7,11}(?!\d)/,
  email: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  whatsapp: /\b(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com\/send)\b/i,
  // @handle (not part of an email), or a link to a social profile.
  social:
    /(?:^|[^A-Z0-9._%+-])@[A-Z0-9_](?:[A-Z0-9_.]{1,29})\b|\b(?:instagram\.com|instagr\.am|t\.me|telegram\.me|line\.me|facebook\.com|fb\.com|tiktok\.com|twitter\.com|x\.com)\//i,
};

/** Kinds of contact detail found in `text`, in a stable order (empty when none). */
export function detectContactDetails(text: string): ContactKind[] {
  return (Object.keys(PATTERNS) as ContactKind[]).filter((k) => PATTERNS[k].test(text));
}
