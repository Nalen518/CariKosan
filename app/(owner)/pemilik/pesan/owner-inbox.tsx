"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, CaretLeft, Check, Info, PaperPlaneRight } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost, apiSend } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import {
  detectContactDetails,
  MAX_MESSAGE_LENGTH,
  type ContactKind,
  type InboxItem,
  type Message,
} from "@/lib/contracts/inquiries";
import type { Viewing } from "@/lib/contracts/viewings";
import { dateLabel, fullLabel, timeLabel, wibDate, wibDatePlus } from "@/lib/format-date";
import { initials } from "@/lib/listing-labels";
import { createClient } from "@/lib/supabase/client";

// Figma 24 Owner Inbox. FR-CHAT-02/04 (unread first, snippet), FR-VIEW-07 (confirm from the thread),
// FR-AUTH-05 (no phone/email shown). API INQ-02/03/04/05 + Realtime (§5), VW-04 (requests), VW-05.

const pill = "flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium";
const pillOff = `${pill} border-border-strong bg-background text-ink`;
const pillOn = `${pill} border-primary bg-brand-subtle text-primary`;
const avatar = "bg-muted text-ink-soft grid shrink-0 place-items-center rounded-full";

const KIND_LABELS: Record<ContactKind, string> = {
  phone: "nomor HP",
  email: "email",
  whatsapp: "link WhatsApp",
  social: "akun media sosial",
};

type Filter = "all" | "unread" | "viewing";

function when(iso: string) {
  return wibDate(iso) === wibDate(new Date()) ? timeLabel(iso) : dateLabel(iso);
}

export function OwnerInbox({ myId }: { myId: string }) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const inbox = useQuery({
    queryKey: ["inbox"],
    queryFn: () => apiGet<Paginated<InboxItem>>("/inquiries", { pageSize: "50" }),
    refetchInterval: 60_000,
  });
  // Requested viewings in the next 14 days, to offer confirm from the thread (FR-VIEW-07).
  const calendar = useQuery({
    queryKey: ["calendar", "requests"],
    queryFn: () =>
      apiGet<{ data: Viewing[] }>("/viewings/calendar", {
        from: wibDatePlus(0),
        to: wibDatePlus(13),
      }),
    refetchInterval: 60_000,
  });

  const requestFor = useCallback(
    (t: InboxItem) =>
      calendar.data?.data.find(
        (v) =>
          v.status === "requested" &&
          v.listing.id === t.listing.id &&
          v.tenant.id === t.counterpart.id,
      ),
    [calendar.data],
  );

  const threads = useMemo(() => {
    const all = inbox.data?.data ?? [];
    if (filter === "unread") return all.filter((t) => t.unreadCount > 0);
    if (filter === "viewing") return all.filter((t) => requestFor(t));
    return all;
  }, [inbox.data, filter, requestFor]);
  const unreadThreads = (inbox.data?.data ?? []).filter((t) => t.unreadCount > 0).length;
  const current = (inbox.data?.data ?? []).find((t) => t.id === selected) ?? threads[0] ?? null;

  return (
    // below lg: the list, or the open conversation with a back button (one pane at a time)
    <div className="flex h-[calc(100dvh-65px)] lg:h-screen">
      <section
        className={`bg-background flex w-full shrink-0 flex-col overflow-y-auto border-r lg:w-[380px] ${selected ? "max-lg:hidden" : ""}`}
      >
        <div className="flex flex-col gap-4 px-4 pt-6 pb-5 lg:px-6 lg:pt-8">
          <h1 className="page-title">Pesan masuk</h1>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "Semua"],
                ["unread", `Belum dibaca (${unreadThreads})`],
                ["viewing", "Viewing"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={filter === key ? pillOn : pillOff}
              >
                {filter === key && <Check size={16} aria-hidden />}
                {label}
              </button>
            ))}
          </div>
        </div>
        {inbox.isPending && <p className="text-ink-soft px-6 text-sm">Memuat pesan…</p>}
        {!inbox.isPending && !threads.length && (
          <p className="text-ink-soft px-6 text-sm">
            {filter === "all" ? "Belum ada pesan dari calon penyewa." : "Nggak ada pesan di sini."}
          </p>
        )}
        <ul className="border-t">
          {threads.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-current={current?.id === t.id ? "true" : undefined}
                onClick={() => setSelected(t.id)}
                className="hover:bg-cream aria-[current=true]:bg-cream aria-[current=true]:border-l-primary flex w-full gap-3 border-b border-l-[3px] border-l-transparent px-6 py-4 text-left"
              >
                <span className={`${avatar} size-10 text-xs`}>
                  {initials(t.counterpart.displayName)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-baseline gap-2">
                    <span className="text-ink text-sm font-semibold">
                      {t.counterpart.displayName}
                    </span>
                    <span className="text-muted-foreground flex-1 truncate text-xs">
                      {t.listing.title}
                    </span>
                    {t.lastMessage && (
                      <span className="text-muted-foreground text-xs">
                        {when(t.lastMessage.at)}
                      </span>
                    )}
                  </span>
                  <span
                    className={`truncate text-sm ${t.unreadCount ? "text-ink" : "text-ink-soft"}`}
                  >
                    {t.lastMessage?.snippet}
                  </span>
                </span>
                {t.unreadCount > 0 && (
                  <span
                    className="bg-primary size-2 shrink-0 rounded-full"
                    aria-label={`${t.unreadCount} belum dibaca`}
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className={`flex min-w-0 flex-1 flex-col ${selected ? "" : "max-lg:hidden"}`}>
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="bg-background text-ink flex items-center gap-1 border-b px-4 py-3 text-sm font-medium lg:hidden"
        >
          <CaretLeft size={16} aria-hidden />
          Semua pesan
        </button>
        {current ? (
          <Thread
            key={current.id}
            thread={current}
            myId={myId}
            request={requestFor(current)}
            onActivity={() => {
              void queryClient.invalidateQueries({ queryKey: ["inbox"] });
              void queryClient.invalidateQueries({ queryKey: ["calendar"] });
            }}
          />
        ) : (
          <section className="grid flex-1 place-items-center">
            <p className="text-ink-soft text-sm">Pilih percakapan di kiri.</p>
          </section>
        )}
      </div>
    </div>
  );
}

type RealtimeRow = {
  id: string;
  inquiry_id: string;
  sender_id: string;
  body: string;
  contains_contact: boolean;
  created_at: string;
};

function Thread({
  thread,
  myId,
  request,
  onActivity,
}: {
  thread: InboxItem;
  myId: string;
  request: Viewing | undefined;
  onActivity: () => void;
}) {
  const [items, setItems] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [warning, setWarning] = useState<ContactKind[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const name = thread.counterpart.displayName;

  const append = useCallback(
    (m: Message) => setItems((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    apiGet<{ data: Message[] }>(`/inquiries/${thread.id}/messages`)
      .then(({ data }) => {
        if (cancelled) return;
        setItems(data);
        return apiSend("PATCH", `/inquiries/${thread.id}/read`).then(onActivity);
      })
      .catch(() => !cancelled && setError("Riwayat chat belum bisa dimuat."));
    const supabase = createClient();
    const channel = supabase
      .channel(`inquiry:${thread.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "inquiry_messages",
          filter: `inquiry_id=eq.${thread.id}`,
        },
        (payload) => {
          const r = payload.new as RealtimeRow;
          append({
            id: r.id,
            inquiryId: r.inquiry_id,
            senderId: r.sender_id,
            body: r.body,
            containsContact: r.contains_contact,
            createdAt: r.created_at,
          });
          void apiSend("PATCH", `/inquiries/${thread.id}/read`).catch(() => {});
        },
      )
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
    // onActivity is a fresh closure each render; only the thread matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.id, append]);

  useEffect(() => {
    // Braces matter: newer Chromium returns a Promise from scrollIntoView, which must not be
    // returned from an effect (React would call it as the cleanup).
    bottom.current?.scrollIntoView({ block: "end" });
  }, [items.length]);

  async function send(confirmContactShare: boolean) {
    const body = draft.trim();
    if (!body) return;
    const kinds = detectContactDetails(body);
    if (kinds.length && !confirmContactShare) return setWarning(kinds);
    setBusy(true);
    setError(null);
    try {
      append(
        await apiPost<Message>(`/inquiries/${thread.id}/messages`, { body, confirmContactShare }),
      );
      setDraft("");
      setWarning(null);
      onActivity();
    } catch (err) {
      const code = err instanceof ApiProblem ? err.problem.code : "";
      if (code === "CONTACT_DETAILS_DETECTED") setWarning(kinds.length ? kinds : ["phone"]);
      else if (code === "RATE_LIMITED") setError("Terlalu banyak pesan. Tunggu sebentar ya.");
      else setError("Pesan belum terkirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(id: string) {
    setBusy(true);
    setError(null);
    try {
      await apiSend("PATCH", `/viewings/${id}/confirm`);
      onActivity();
    } catch {
      setError("Viewing belum bisa dikonfirmasi. Mungkin sudah dibatalkan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col" aria-label={`Percakapan dengan ${name}`}>
      <div className="bg-background flex flex-wrap items-center gap-3 border-b px-4 py-4 lg:px-7 lg:py-5">
        <span className={`${avatar} size-11 text-xs`}>{initials(name)}</span>
        <div className="flex flex-1 flex-col">
          <h2 className="text-ink text-xl leading-7 font-semibold">{name}</h2>
          <p className="text-ink-soft text-xs">Tanya soal {thread.listing.title}</p>
        </div>
        {request && (
          <StatusBadge tone="pending" icon={Info}>
            Minta viewing {fullLabel(request.start)}
          </StatusBadge>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 lg:p-7">
        {items.map((m) => {
          const mine = m.senderId === myId;
          return (
            <div key={m.id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
              <p
                className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-line lg:max-w-[520px] ${mine ? "bg-ink text-white" : "bg-background text-ink border"}`}
              >
                <span className="sr-only">{mine ? "Kamu: " : `${name}: `}</span>
                {m.body}
              </p>
              <span className="text-muted-foreground text-xs">{when(m.createdAt)}</span>
            </div>
          );
        })}
        {request && (
          <div className="border-sogan bg-sogan-subtle flex items-center gap-3 rounded-[12px] border px-4 py-3.5">
            <Calendar size={20} className="text-sogan" aria-hidden />
            <div className="flex flex-1 flex-col gap-0.5">
              <p className="text-ink text-sm font-semibold">
                {name} minta viewing {fullLabel(request.start)}
              </p>
              <p className="text-ink-soft text-xs">Konfirmasi maksimal 24 jam setelah diminta.</p>
            </div>
            <Link href="/pemilik/jadwal" className={buttonVariants({ variant: "outline" })}>
              Tawarkan jam lain
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(request.id)}
              className={buttonVariants()}
            >
              <Check aria-hidden />
              Konfirmasi
            </button>
          </div>
        )}
        <div ref={bottom} />
      </div>
      <form
        className="bg-background flex flex-col gap-3 border-t px-4 py-4 lg:px-7"
        onSubmit={(e) => {
          e.preventDefault();
          void send(false);
        }}
      >
        {warning && (
          <Alert tone="warning" role="alert" title="Yakin kirim kontak pribadi?">
            Ada {warning.map((k) => KIND_LABELS[k]).join(", ")} di pesanmu. Lebih aman ngobrol di
            sini dulu.{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => send(true)}
              className="text-ink font-semibold underline"
            >
              Tetap kirim
            </button>
          </Alert>
        )}
        {error && <p className="text-sogan text-xs">{error}</p>}
        <div className="border-border-strong focus-within:border-ring flex flex-1 items-center gap-3 rounded-md border py-2 pr-2 pl-4">
          <input
            aria-label="Tulis balasan"
            placeholder="Tulis balasan"
            maxLength={MAX_MESSAGE_LENGTH}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setWarning(null);
            }}
            className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-sm outline-none"
          />
          <button
            type="submit"
            aria-label="Kirim"
            disabled={busy || !draft.trim()}
            className="bg-primary hover:bg-brand-hover grid size-9 place-items-center rounded-sm text-white disabled:opacity-50"
          >
            <PaperPlaneRight size={18} />
          </button>
        </div>
      </form>
    </section>
  );
}
