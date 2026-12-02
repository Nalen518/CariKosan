"use client";

import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/components/header-account";
import { apiGet } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import type { InboxItem } from "@/lib/contracts/inquiries";
import type { Viewing } from "@/lib/contracts/viewings";
import { initials } from "@/lib/listing-labels";
import { wibDatePlus } from "@/lib/format-date";

// Live parts of the Figma "Console Sidebar" (UI-5): signed-in user (ME-01) and queue counts.

export function ConsoleUser({ roleLabel }: { roleLabel: string }) {
  const { data: me } = useMe();
  const name = me?.displayName ?? "…";
  return (
    <>
      <span className="bg-brand-subtle text-primary grid size-9 place-items-center rounded-full text-xs font-medium">
        {me ? initials(name) : ""}
      </span>
      <div className="flex flex-1 flex-col">
        <span className="text-ink text-sm font-semibold">{name}</span>
        <span className="text-muted-foreground text-xs">{roleLabel}</span>
      </div>
    </>
  );
}

export type CountSource =
  "inbox-unread" | "viewing-requests" | "admin-listings" | "admin-verifications" | "admin-reports";

const total = (path: string, query: Record<string, string>) => async () =>
  (await apiGet<Paginated<unknown>>(path, { ...query, pageSize: "1" })).total;

const SOURCES: Record<CountSource, () => Promise<number>> = {
  // INQ-02: threads with unread messages
  "inbox-unread": async () =>
    (await apiGet<Paginated<InboxItem>>("/inquiries", { pageSize: "50" })).data.filter(
      (t) => t.unreadCount > 0,
    ).length,
  // VW-04: requests waiting for the owner in the next 14 days (FR-VIEW-04, 24 h)
  "viewing-requests": async () =>
    (
      await apiGet<{ data: Viewing[] }>("/viewings/calendar", {
        from: wibDatePlus(0),
        to: wibDatePlus(13),
      })
    ).data.filter((v) => v.status === "requested").length,
  "admin-listings": total("/admin/listings/pending", {}), // ADM-01
  "admin-verifications": total("/admin/verifications", { status: "pending_review" }), // ADM-03
  "admin-reports": total("/admin/reports", { status: "open" }), // ADM-06
};

/** FR-MOD-05 queue count badge; hidden at zero. Polled every 60 s like the inbox badge (§5). */
export function NavCount({ source }: { source: CountSource }) {
  const { data } = useQuery({
    queryKey: ["console-count", source],
    queryFn: SOURCES[source],
    refetchInterval: 60_000,
  });
  if (!data) return null;
  return (
    <span className="bg-primary rounded-full px-[7px] py-px text-xs font-medium text-white">
      {data}
      <span className="sr-only"> baru</span>
    </span>
  );
}
