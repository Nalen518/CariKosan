"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LockKey, PaperPlaneRight } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { ApiProblem, apiGet, apiPost, apiSend } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import {
  detectContactDetails,
  MAX_MESSAGE_LENGTH,
  type ContactKind,
  type InboxItem,
  type Message,
} from "@/lib/contracts/inquiries";
import { dateLabel, timeLabel, wibDate } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/client";

// FR-CHAT-01…05. Sending goes through INQ-01 (first message) / INQ-04; history INQ-02/03; read INQ-05.
// New messages arrive over Supabase Realtime (API_Contract.md §5). FR-CHAT-03 / D-8: contact details
// get a warning first, then the user may send anyway (confirmContactShare).

const quick = ["Boleh bawa motor?", "Listrik token atau ikut sewa?", "Bisa bayar per 6 bulan?"];

const KIND_LABELS: Record<ContactKind, string> = {
  phone: "nomor HP",
  email: "email",
  whatsapp: "link WhatsApp",
  social: "akun media sosial",
};

type RealtimeRow = {
  id: string;
  inquiry_id: string;
  sender_id: string;
  body: string;
  contains_contact: boolean;
  created_at: string;
};

const fromRow = (r: RealtimeRow): Message => ({
  id: r.id,
  inquiryId: r.inquiry_id,
  senderId: r.sender_id,
  body: r.body,
  containsContact: r.contains_contact,
  createdAt: r.created_at,
});

export function Chat({
  listingId,
  myId,
  ownerName,
}: {
  listingId: string;
  myId: string;
  ownerName: string;
}) {
  const [threadId, setThreadId] = useState<string | null>(null);
  const [items, setItems] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [warning, setWarning] = useState<ContactKind[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLLIElement>(null);

  const append = useCallback((m: Message) => {
    setItems((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
  }, []);

  const load = useCallback(async (id: string) => {
    const { data } = await apiGet<{ data: Message[] }>(`/inquiries/${id}/messages`);
    setItems(data);
    void apiSend("PATCH", `/inquiries/${id}/read`).catch(() => {});
  }, []);

  // Existing thread for this listing (one per tenant per listing, INQ-01).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const inbox = await apiGet<Paginated<InboxItem>>("/inquiries", { pageSize: "50" });
        const thread = inbox.data.find((t) => t.listing.id === listingId);
        if (thread && !cancelled) {
          setThreadId(thread.id);
          await load(thread.id);
        }
      } catch {
        if (!cancelled) setError("Riwayat chat belum bisa dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [listingId, load]);

  // Realtime: RLS only delivers rows of threads the user takes part in.
  useEffect(() => {
    if (!threadId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`inquiry:${threadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "inquiry_messages",
          filter: `inquiry_id=eq.${threadId}`,
        },
        (payload) => {
          append(fromRow(payload.new as RealtimeRow));
          void apiSend("PATCH", `/inquiries/${threadId}/read`).catch(() => {});
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [threadId, append]);

  useEffect(() => {
    // Braces matter: newer Chromium returns a Promise from scrollIntoView, which must not be
    // returned from an effect (React would call it as the cleanup).
    bottom.current?.scrollIntoView({ block: "end" });
  }, [items.length]);

  async function send(confirmContactShare: boolean) {
    const body = draft.trim();
    if (!body) return;
    const kinds = detectContactDetails(body);
    if (kinds.length && !confirmContactShare) {
      setWarning(kinds);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (threadId) {
        append(
          await apiPost<Message>(`/inquiries/${threadId}/messages`, { body, confirmContactShare }),
        );
      } else {
        const thread = await apiPost<InboxItem>("/inquiries", {
          listingId,
          message: body,
          confirmContactShare,
        });
        setThreadId(thread.id);
        await load(thread.id);
      }
      setDraft("");
      setWarning(null);
    } catch (err) {
      const p = err instanceof ApiProblem ? err.problem : null;
      if (p?.code === "CONTACT_DETAILS_DETECTED") setWarning(kinds.length ? kinds : ["phone"]);
      else if (p?.code === "RATE_LIMITED") setError("Terlalu banyak pesan. Tunggu sebentar ya.");
      else if (p?.code === "ACCOUNT_RESTRICTED") setError("Akunmu sedang dibatasi.");
      else setError("Pesan belum terkirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-1 flex-col items-center gap-3 overflow-y-auto px-4 pt-5 pb-4 sm:px-6">
        {loading && <p className="text-muted-foreground text-xs">Memuat chat…</p>}
        {!loading && !items.length && (
          <p className="text-ink-soft text-center text-sm">
            Belum ada pesan. Tanya apa aja ke {ownerName}, misalnya soal kamar atau aturan kos.
          </p>
        )}
        <ol className="flex w-full flex-col gap-3" aria-label="Pesan" aria-live="polite">
          {items.map((m, i) => {
            const mine = m.senderId === myId;
            const day = wibDate(m.createdAt);
            const showDay = i === 0 || day !== wibDate(items[i - 1]!.createdAt);
            return (
              <li key={m.id} className="flex flex-col gap-1">
                {showDay && (
                  <p className="text-muted-foreground self-center text-xs">
                    {day === wibDate(new Date()) ? "Hari ini" : dateLabel(m.createdAt)}
                  </p>
                )}
                <div className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                  <p
                    className={`max-w-[328px] rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-line ${
                      mine ? "bg-ink text-white" : "bg-muted text-ink"
                    }`}
                  >
                    <span className="sr-only">{mine ? "Kamu: " : `${ownerName}: `}</span>
                    {m.body}
                  </p>
                  <span className="text-muted-foreground text-xs">{timeLabel(m.createdAt)}</span>
                </div>
              </li>
            );
          })}
          <li ref={bottom} aria-hidden />
        </ol>
        {!items.length && !loading && (
          <div className="flex w-full flex-wrap gap-2">
            {quick.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setDraft(q)}
                className="border-border-strong bg-background text-ink hover:bg-muted flex h-9 items-center rounded-full border px-4 text-sm font-medium"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        className="flex flex-col gap-3 border-t px-4 pt-4 pb-5 sm:px-6"
        onSubmit={(e) => {
          e.preventDefault();
          void send(false);
        }}
      >
        {warning && (
          <Alert tone="warning" role="alert" title="Yakin kirim kontak pribadi?">
            Kami lihat ada {warning.map((k) => KIND_LABELS[k]).join(", ")} di pesanmu. Ngobrol di
            sini aja sampai kamu yakin, biar aman dari penipuan.{" "}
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
        <div
          className={`flex items-center gap-2.5 rounded-[12px] border-[1.5px] py-2 pr-2 pl-4 ${warning ? "border-destructive" : "border-border-strong"}`}
        >
          <input
            aria-label={`Tulis pesan ke ${ownerName}`}
            aria-invalid={warning ? true : undefined}
            maxLength={MAX_MESSAGE_LENGTH}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setWarning(null);
            }}
            className="text-ink min-w-0 flex-1 text-sm outline-none"
          />
          <button
            type="submit"
            aria-label="Kirim"
            disabled={busy || !draft.trim()}
            className="bg-primary hover:bg-brand-hover grid size-10 place-items-center rounded-md text-white disabled:opacity-50"
          >
            <PaperPlaneRight size={20} />
          </button>
        </div>
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <LockKey size={14} aria-hidden />
          Nomor HP kamu dan pemilik disembunyikan.
        </p>
      </form>
    </>
  );
}
