"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Info, Warning, X } from "@phosphor-icons/react";
import { Note, Pills } from "@/components/admin-client";
import { PageTitle, panel } from "@/components/admin-parts";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiSend } from "@/lib/api-client";
import type { AiLogItem } from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import { addDaysYmd, dateLabel, timeLabel, wibDate } from "@/lib/format-date";

// Figma 30 Admin AI Logs. FR-AILOG-02/03/04. API ADM-08 (date + classification, incl. out_of_scope),
// ADM-09 (dismiss/warn/restrict/escalate, note required).

type Cls = AiLogItem["classification"];
const BADGE: Record<Cls, React.ReactNode> = {
  flagged: (
    <StatusBadge tone="danger" icon={X}>
      Ditandai
    </StatusBadge>
  ),
  normal: (
    <StatusBadge tone="success" icon={Check}>
      Normal
    </StatusBadge>
  ),
  error: (
    <StatusBadge tone="pending" icon={Info}>
      Error
    </StatusBadge>
  ),
  out_of_scope: (
    <StatusBadge tone="neutral" icon={Info}>
      Di luar topik
    </StatusBadge>
  ),
};
const ACTIONS = {
  dismiss: "Diabaikan",
  warn: "Diperingatkan",
  restrict: "Dibatasi",
  escalate: "Dieskalasi",
} as const;
const userLabel = (l: AiLogItem) => (l.userId ? `u_${l.userId.slice(0, 4)}` : "Tamu");

/** ADM-08 total for a date range and optional class (pageSize 1, only `total` is used). */
function useAiLogCount(from: string, to: string, c?: Cls) {
  return useQuery({
    queryKey: ["admin", "ai-logs", "count", from, to, c ?? "all"],
    queryFn: async () =>
      (
        await apiGet<Paginated<AiLogItem>>("/admin/ai-logs", {
          from,
          to,
          ...(c && { classification: c }),
          pageSize: "1",
        })
      ).total,
  }).data;
}

export function AiLogs() {
  const queryClient = useQueryClient();
  const today = wibDate(new Date());
  const [from, setFrom] = useState(addDaysYmd(today, -6));
  const [to, setTo] = useState(today);
  const [cls, setCls] = useState<Cls | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const range = { from, to };

  const list = useQuery({
    queryKey: ["admin", "ai-logs", from, to, cls],
    queryFn: () =>
      apiGet<Paginated<AiLogItem>>("/admin/ai-logs", {
        ...range,
        ...(cls !== "all" && { classification: cls }),
        pageSize: "50",
      }),
  });
  const total = useAiLogCount(from, to);
  const flagged = useAiLogCount(from, to, "flagged");
  const errors = useAiLogCount(from, to, "error");

  const items = list.data?.data ?? [];
  const current = items.find((l) => l.id === selectedId) ?? items[0] ?? null;

  return (
    <>
      <PageTitle
        title="Log pencarian AI"
        sub={`${total ?? 0} pencarian di rentang ini. ${flagged ?? 0} ditandai, ${errors ?? 0} error.`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-ink-soft flex items-center gap-2 text-sm">
          Dari
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
            className="border-border-strong h-9 rounded-md border px-2"
          />
        </label>
        <label className="text-ink-soft flex items-center gap-2 text-sm">
          sampai
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => e.target.value && setTo(e.target.value)}
            className="border-border-strong h-9 rounded-md border px-2"
          />
        </label>
        <Pills
          items={[
            { value: "all", label: "Semua" },
            { value: "normal", label: "Normal" },
            { value: "flagged", label: `Ditandai (${flagged ?? 0})` },
            { value: "error", label: `Error (${errors ?? 0})` },
            { value: "out_of_scope", label: "Di luar topik" },
          ]}
          value={cls}
          onChange={(v) => {
            setCls(v);
            setSelectedId(null);
          }}
        />
      </div>
      <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-start">
        <div className="bg-background min-w-0 flex-1 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-cream text-muted-foreground text-xs">
              <tr>
                {["Waktu", "Pengguna", "Pertanyaan", "Kelas"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              {items.map((l) => {
                const on = current?.id === l.id;
                return (
                  <tr
                    key={l.id}
                    className={`cursor-pointer ${on ? "bg-cream" : "hover:bg-muted/50"}`}
                    onClick={() => setSelectedId(l.id)}
                  >
                    <td
                      className={`text-muted-foreground border-l-[3px] px-4 py-3 ${on ? "border-l-primary" : "border-l-transparent"}`}
                    >
                      <button
                        type="button"
                        className="text-left"
                        aria-pressed={on}
                        onClick={() => setSelectedId(l.id)}
                      >
                        {wibDate(l.createdAt) === today
                          ? timeLabel(l.createdAt)
                          : dateLabel(l.createdAt)}
                      </button>
                    </td>
                    <td className="text-muted-foreground px-4">{userLabel(l)}</td>
                    <td className="text-ink px-4 py-3">{l.queryText}</td>
                    <td className="px-4">{BADGE[l.classification]}</td>
                  </tr>
                );
              })}
              {!list.isPending && !items.length && (
                <tr>
                  <td colSpan={4} className="text-ink-soft px-4 py-6 text-sm">
                    Nggak ada log di rentang ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {current && (
          <Detail
            key={current.id}
            l={current}
            onDone={() => void queryClient.invalidateQueries({ queryKey: ["admin", "ai-logs"] })}
          />
        )}
      </div>
    </>
  );
}

function Detail({ l, onDone }: { l: AiLogItem; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: keyof typeof ACTIONS) {
    if (!note.trim()) return setError("Tulis catatan dulu.");
    setBusy(true);
    setError(null);
    try {
      await apiSend("PATCH", `/admin/ai-logs/${l.id}/action`, { action, note: note.trim() });
      setNote("");
      onDone();
    } catch (err) {
      setError(
        err instanceof ApiProblem && err.problem.status === 422 && !l.userId
          ? "Tamu nggak punya akun, jadi nggak bisa diperingatkan."
          : "Belum berhasil. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${panel} w-full lg:w-[420px]`}>
      <div className="flex items-center justify-between">
        <h2 className="text-ink text-xl leading-7 font-semibold">Pencarian {userLabel(l)}</h2>
        {BADGE[l.classification]}
      </div>
      <p className="text-muted-foreground text-xs">
        {dateLabel(l.createdAt)}, {timeLabel(l.createdAt)}. {l.userId ? "Pengguna masuk" : "Tamu"}.
        {l.endpoint === "compare" ? " Bandingkan." : ""}
        {l.latencyMs != null && ` ${Math.round(l.latencyMs / 100) / 10} detik.`}
      </p>
      <div className="bg-cream rounded-md p-3">
        <p className="text-muted-foreground text-xs">Pertanyaan</p>
        <p className="text-ink text-sm whitespace-pre-line">{l.queryText}</p>
      </div>
      {l.responseText && (
        <div className="rounded-md border p-3">
          <p className="text-muted-foreground text-xs">Jawaban AI</p>
          <p className="text-ink text-sm">{l.responseText}</p>
        </div>
      )}
      {l.flagReasons.length > 0 && (
        <>
          <h3 className="text-ink text-sm font-semibold">Kenapa ditandai</h3>
          <ul className="flex flex-col gap-2">
            {l.flagReasons.map((r) => (
              <li key={r} className="text-ink-soft flex items-center gap-2 text-sm">
                <Warning size={16} className="text-destructive shrink-0" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </>
      )}
      {l.reviewedAt ? (
        <p className="text-success flex items-center gap-1 text-sm">
          <Check size={16} aria-hidden />
          {l.action ? ACTIONS[l.action] : "Sudah ditinjau"}, {dateLabel(l.reviewedAt)}
        </p>
      ) : (
        <>
          <Note
            id="ai-note"
            label="Catatan (wajib, dicatat di audit trail)"
            placeholder="Misal: percobaan ambil data pribadi"
            value={note}
            onChange={setNote}
          />
          {error && (
            <p role="alert" className="text-sogan text-xs">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => act("dismiss")}
              className={buttonVariants({ variant: "ghost" })}
            >
              Abaikan
            </button>
            <button
              type="button"
              disabled={busy || !l.userId}
              onClick={() => act("warn")}
              className={buttonVariants({ variant: "outline" })}
            >
              Peringatkan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act("restrict")}
              className={buttonVariants({ variant: "outline" })}
            >
              Batasi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act("escalate")}
              className={buttonVariants({ variant: "destructive" })}
            >
              Eskalasi
            </button>
          </div>
        </>
      )}
    </section>
  );
}
