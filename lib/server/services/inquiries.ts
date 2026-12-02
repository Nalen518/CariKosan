import "server-only";
import type { Paginated } from "@/lib/contracts/common";
import {
  detectContactDetails,
  MESSAGES_PAGE_SIZE,
  type InboxItem,
  type Message,
} from "@/lib/contracts/inquiries";
import type { Caller, Db } from "@/lib/server/auth";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { RATE_LIMITS, rateLimit } from "@/lib/server/rate-limit";
import type { Tables, TablesInsert } from "@/lib/supabase/database.types";

const SNIPPET_LENGTH = 80;

const toItem = (r: Tables<"inquiry_inbox">): InboxItem => ({
  id: r.id!,
  listing: { id: r.listing_id!, title: r.listing_title! },
  counterpart: {
    id: r.counterpart_id!,
    displayName: r.counterpart_display_name ?? "Pengguna terhapus",
  },
  lastMessage:
    r.last_body && r.last_at
      ? { snippet: r.last_body.slice(0, SNIPPET_LENGTH), at: r.last_at }
      : null,
  unreadCount: r.unread_count ?? 0,
});

const toMessage = (m: Tables<"inquiry_messages">): Message => ({
  id: m.id,
  inquiryId: m.inquiry_id,
  senderId: m.sender_id,
  body: m.body,
  containsContact: m.contains_contact,
  createdAt: m.created_at,
});

/** FR-CHAT-03 / D-8: warn first; once confirmed the message is sent unchanged and flagged. */
function contactCheck(body: string, confirmed: boolean | undefined): boolean {
  const kinds = detectContactDetails(body);
  if (kinds.length && !confirmed) {
    throw new ApiError(
      422,
      "CONTACT_DETAILS_DETECTED",
      `message contains contact details: ${kinds.join(", ")}`,
      kinds.map((k) => ({ field: "body", message: k })),
    );
  }
  return kinds.length > 0;
}

/**
 * Writes the message with the service role: clients have no INSERT grant on inquiry_messages
 * (security audit, issue #5), so the contact flag (D-8) and the rate limit cannot be skipped by
 * calling Supabase directly. The caller has already been checked as a participant who can write
 * (route: requireAuth/requireRole/requireCanWrite; thread: ownThread or their own new thread).
 */
async function insertMessage(
  caller: Caller,
  admin: Db,
  inquiryId: string,
  body: string,
  containsContact: boolean,
) {
  return toMessage(
    must(
      await admin
        .from("inquiry_messages")
        .insert({
          inquiry_id: inquiryId,
          sender_id: caller.userId,
          body,
          contains_contact: containsContact,
        })
        .select("*")
        .single(),
    ),
  );
}

async function inboxItem(caller: Caller, id: string): Promise<InboxItem> {
  return toItem(must(await caller.db.from("inquiry_inbox").select("*").eq("id", id).single()));
}

/** The caller's own thread (as tenant or owner), else 404. */
async function ownThread(caller: Caller, id: string) {
  const t = must(
    await caller.db.from("inquiries").select("id, tenant_id, owner_id").eq("id", id).maybeSingle(),
  );
  if (!t || (t.tenant_id !== caller.userId && t.owner_id !== caller.userId)) {
    throw new ApiError(404, "NOT_FOUND");
  }
  return t;
}

/**
 * INQ-01: opens a thread with the first message, or appends to the tenant's existing thread for
 * that listing (then 200 instead of 201).
 */
export async function openInquiry(
  caller: Caller,
  admin: Db,
  input: { listingId: string; message: string; confirmContactShare?: boolean },
): Promise<{ status: 200 | 201; body: InboxItem }> {
  const containsContact = contactCheck(input.message, input.confirmContactShare);
  await rateLimit(admin, `inquiry-messages:${caller.userId}`, RATE_LIMITS.inquiryMessages);

  const find = async () =>
    must(
      await caller.db
        .from("inquiries")
        .select("id")
        .eq("tenant_id", caller.userId)
        .eq("listing_id", input.listingId)
        .maybeSingle(),
    );

  let thread = await find();
  let status: 200 | 201 = 200;
  if (!thread) {
    const created = await caller.db
      .from("inquiries")
      // owner_id is set by the inquiries_guard trigger (clients are not granted that column).
      .insert({
        listing_id: input.listingId,
        tenant_id: caller.userId,
      } as TablesInsert<"inquiries">)
      .select("id")
      .single();
    if (created.error?.code === "23505") {
      thread = await find(); // created concurrently by another request
    } else {
      thread = must(created);
      status = 201;
    }
  }
  await insertMessage(caller, admin, thread!.id, input.message, containsContact);
  return { status, body: await inboxItem(caller, thread!.id) };
}

/** INQ-02: unread threads first, then newest (FR-CHAT-04). No phone or email. */
export async function inbox(
  caller: Caller,
  page: number,
  pageSize: number,
): Promise<Paginated<InboxItem>> {
  const from = (page - 1) * pageSize;
  const res = await caller.db
    .from("inquiry_inbox")
    .select("*", { count: "exact" })
    .order("has_unread", { ascending: false })
    .order("last_at", { ascending: false, nullsFirst: false })
    .range(from, from + pageSize - 1);
  return { data: must(res).map(toItem), page, pageSize, total: res.count ?? 0 };
}

/**
 * INQ-03: 50 per page, oldest → newest within the page. `nextBefore` is the cursor for the
 * previous (older) page, or null when there is none.
 */
export async function messages(
  caller: Caller,
  id: string,
  before?: string,
): Promise<{ data: Message[]; nextBefore: string | null }> {
  await ownThread(caller, id);
  let q = caller.db.from("inquiry_messages").select("*").eq("inquiry_id", id);
  if (before) q = q.lt("created_at", before);
  const rows = must(
    await q.order("created_at", { ascending: false }).limit(MESSAGES_PAGE_SIZE + 1),
  );
  const page = rows.slice(0, MESSAGES_PAGE_SIZE).reverse();
  return {
    data: page.map(toMessage),
    nextBefore: rows.length > MESSAGES_PAGE_SIZE ? page[0]!.created_at : null,
  };
}

/** INQ-04: send a message in an existing thread. */
export async function sendMessage(
  caller: Caller,
  admin: Db,
  id: string,
  input: { body: string; confirmContactShare?: boolean },
): Promise<Message> {
  await ownThread(caller, id);
  const containsContact = contactCheck(input.body, input.confirmContactShare);
  await rateLimit(admin, `inquiry-messages:${caller.userId}`, RATE_LIMITS.inquiryMessages);
  return insertMessage(caller, admin, id, input.body, containsContact);
}

/** INQ-05: mark the thread read for the caller. Update-then-insert (no UPDATE on the key columns). */
export async function markThreadRead(caller: Caller, id: string): Promise<void> {
  await ownThread(caller, id);
  const now = new Date().toISOString();
  const updated = must(
    await caller.db
      .from("inquiry_reads")
      .update({ last_read_at: now })
      .eq("inquiry_id", id)
      .eq("user_id", caller.userId)
      .select("inquiry_id"),
  );
  if (!updated.length) {
    const ins = await caller.db
      .from("inquiry_reads")
      .insert({ inquiry_id: id, user_id: caller.userId, last_read_at: now });
    if (ins.error?.code !== "23505") must(ins);
  }
}
