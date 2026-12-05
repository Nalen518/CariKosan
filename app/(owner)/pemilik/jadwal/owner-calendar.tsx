"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  CaretLeft,
  CaretRight,
  Chat,
  Check,
  Clock,
  House,
  Info,
  X,
} from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost, apiSend } from "@/lib/api-client";
import type { Availability } from "@/lib/contracts/listings";
import type { Slot, Viewing } from "@/lib/contracts/viewings";
import {
  addDaysYmd,
  dateLabel,
  fullLabel,
  isoWeekday,
  mondayOf,
  timeLabel,
  wibDate,
  wibHour,
} from "@/lib/format-date";
import { AvailabilityEditor } from "./availability-editor";

// Figma 25 Owner Calendar. FR-VIEW-01 (weekly hours), FR-VIEW-02 (bookings with inquiry ref),
// FR-VIEW-06/07 (confirm, confirm stay). API VW-04/05/06/07/08/09/10, OWN-11/12.

const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const styles: Record<string, { box: string; label: string }> = {
  requested: { box: "border-sogan bg-sogan-subtle", label: "Menunggu" },
  confirmed: { box: "border-primary bg-brand-subtle", label: "Dikonfirmasi" },
  completed: { box: "border-border-strong bg-muted", label: "Selesai" },
  no_show: { box: "border-border-strong bg-muted", label: "Nggak datang" },
  cancelled: { box: "border-border-strong bg-muted line-through", label: "Dibatalkan" },
};
const legend = [
  ["bg-success-subtle", "Jam tersedia"],
  ["bg-sogan-subtle", "Menunggu konfirmasi"],
  ["bg-brand-subtle", "Dikonfirmasi"],
  ["bg-muted", "Selesai"],
];

const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: "Jam itu sudah terisi. Pilih jam lain.",
  INVALID_STATE: "Viewing ini sudah berubah status. Muat ulang halaman.",
};
const errorText = (err: unknown) =>
  (err instanceof ApiProblem && MESSAGES[err.problem.code]) || "Belum berhasil. Coba lagi.";

/** "2026-08" for <input type="month">. */
const thisMonth = () => wibDate(new Date()).slice(0, 7);

export function OwnerCalendar() {
  const queryClient = useQueryClient();
  const today = wibDate(new Date());
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingHours, setEditingHours] = useState(false);
  const from = addDaysYmd(mondayOf(today), weekOffset * 7);
  const to = addDaysYmd(from, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(from, i));

  const week = useQuery({
    queryKey: ["calendar", from],
    queryFn: () => apiGet<{ data: Viewing[] }>("/viewings/calendar", { from, to }),
  });
  // Recent past (30 days) for "Sudah lewat": no-show / stay confirmation (VW-09/10).
  const past = useQuery({
    queryKey: ["calendar", "past"],
    queryFn: () =>
      apiGet<{ data: Viewing[] }>("/viewings/calendar", {
        from: addDaysYmd(today, -30),
        to: today,
      }),
  });
  const availability = useQuery({
    queryKey: ["availability"],
    queryFn: () => apiGet<Availability>("/owner/availability"),
  });

  const all = useMemo(
    () => [...(week.data?.data ?? []), ...(past.data?.data ?? [])],
    [week.data, past.data],
  );
  const selected = all.find((v) => v.id === selectedId) ?? null;
  const awaitingStay = (past.data?.data ?? []).filter(
    (v) => v.status === "completed" && !v.stayConfirmed,
  );

  const bookings = (week.data?.data ?? []).filter((v) => v.status !== "cancelled");
  const weekly = availability.data?.weekly ?? [];
  const blocked = new Set(availability.data?.blockedDates ?? []);
  const hourOf = (hhmm: string) => Number(hhmm.slice(0, 2));
  const minHour = Math.min(
    8,
    ...weekly.map((w) => hourOf(w.start)),
    ...bookings.map((v) => wibHour(v.start)),
  );
  const maxHour = Math.max(
    17,
    ...weekly.map((w) => hourOf(w.end) - 1),
    ...bookings.map((v) => wibHour(v.start)),
  );
  const hours = Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
  const isOpen = (day: string, hour: number) =>
    !blocked.has(day) &&
    weekly.some(
      (w) =>
        w.weekday === isoWeekday(day) &&
        hour >= hourOf(w.start) &&
        hour < hourOf(w.end) + (w.end.endsWith(":00") ? 0 : 1),
    );

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["calendar"] });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <h1 className="page-title">Jadwal viewing</h1>
          <p className="text-ink-soft text-sm">
            {dateLabel(`${from}T12:00:00+07:00`)} sampai {dateLabel(`${to}T12:00:00+07:00`)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          className={buttonVariants({ variant: "outline" })}
        >
          <CaretLeft aria-hidden />
          Minggu lalu
        </button>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          className={buttonVariants({ variant: "outline" })}
        >
          <CaretRight aria-hidden />
          Minggu depan
        </button>
        <button
          type="button"
          onClick={() => setEditingHours((e) => !e)}
          aria-expanded={editingHours}
          className={buttonVariants()}
        >
          <Clock aria-hidden />
          Atur jam tersedia
        </button>
      </div>

      {editingHours && availability.data && (
        <AvailabilityEditor
          value={availability.data}
          onSaved={() => {
            setEditingHours(false);
            void queryClient.invalidateQueries({ queryKey: ["availability"] });
          }}
          onCancel={() => setEditingHours(false)}
        />
      )}
      {availability.data && !weekly.length && !editingHours && (
        <Alert tone="warning" title="Jam viewing belum diatur">
          Penyewa belum bisa ajukan viewing sampai kamu mengatur jam tersedia.
        </Alert>
      )}

      <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-start">
        <div className="bg-background min-w-0 flex-1 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[720px] table-fixed border-collapse">
            <caption className="sr-only">Jadwal viewing minggu ini</caption>
            <thead>
              <tr className="border-b">
                <td className="w-14" />
                {days.map((d, i) => (
                  <th
                    key={d}
                    scope="col"
                    className={`py-3 text-sm font-medium ${d === today ? "text-primary font-semibold" : "text-ink-soft"}`}
                  >
                    {DAY_SHORT[i]} {Number(d.slice(8))}
                    {blocked.has(d) && (
                      <span className="text-muted-foreground block text-xs font-normal">Libur</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h} className="h-[58px] border-b last:border-b-0">
                  <th
                    scope="row"
                    className="text-muted-foreground pt-2 pl-2 text-left align-top text-xs font-normal"
                  >
                    {String(h).padStart(2, "0")}.00
                  </th>
                  {days.map((d) => {
                    const here = bookings.filter(
                      (v) => wibDate(v.start) === d && wibHour(v.start) === h,
                    );
                    return (
                      <td
                        key={d}
                        className={`border-l p-0.5 align-top ${isOpen(d, h) ? "bg-success-subtle/60" : ""}`}
                      >
                        {here.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedId(v.id)}
                            aria-pressed={selectedId === v.id}
                            className={`aria-pressed:ring-ring block min-h-[54px] w-full rounded-[8px] border-l-[3px] px-2 py-1.5 text-left text-xs aria-pressed:ring-2 ${styles[v.status]?.box ?? ""}`}
                          >
                            <span className="text-ink block font-semibold">
                              {v.tenant.displayName}
                            </span>
                            <span className="text-ink-soft block">
                              {timeLabel(v.start)} · {styles[v.status]?.label}
                            </span>
                          </button>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="bg-background flex w-full shrink-0 flex-col gap-4 rounded-lg border p-4 lg:w-[332px] lg:p-6">
          {selected ? (
            <Details key={selected.id} v={selected} onDone={refresh} />
          ) : (
            <p className="text-ink-soft text-sm">
              {week.isPending ? "Memuat jadwal…" : "Pilih viewing di kalender untuk lihat detail."}
            </p>
          )}
          {awaitingStay.length > 0 && (
            <div className="flex flex-col gap-4 border-t pt-4">
              <p className="text-ink-soft text-sm">Sudah lewat</p>
              {awaitingStay.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className="bg-cream flex flex-col items-start gap-1 rounded-[12px] p-3 text-left"
                >
                  <span className="text-ink text-sm font-semibold">
                    {v.tenant.displayName}, {fullLabel(v.start)}
                  </span>
                  <span className="text-ink-soft text-xs">Jadi ngekos di {v.listing.title}?</span>
                </button>
              ))}
              <p className="text-muted-foreground text-xs">
                Konfirmasi tinggal membuka ulasan penghuni.
              </p>
            </div>
          )}
        </aside>
      </div>

      <ul className="mt-auto flex flex-wrap gap-4">
        {legend.map(([bg, label]) => (
          <li key={label} className="text-muted-foreground flex items-center gap-2 text-xs">
            <span className={`size-3.5 rounded-[3px] ${bg}`} />
            {label}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Actions for one viewing, following the state machine in API_Contract.md §3.7. */
function Details({ v, onDone }: { v: Viewing; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<null | "reschedule" | "stay" | "cancel">(null);
  const [newStart, setNewStart] = useState("");
  const [stayStart, setStayStart] = useState(thisMonth());
  const [stayEnd, setStayEnd] = useState("");

  const [now] = useState(() => Date.now()); // fixed for this panel; it remounts per viewing
  const upcoming =
    (v.status === "requested" || v.status === "confirmed") && new Date(v.end).getTime() > now;
  const withinNoShow =
    v.status === "completed" &&
    !v.stayConfirmed &&
    now <= new Date(v.end).getTime() + 3 * 86_400_000;

  const slots = useQuery({
    queryKey: ["slots", v.listing.id],
    queryFn: () => apiGet<{ slots: Slot[] }>(`/listings/${v.listing.id}/slots`),
    enabled: mode === "reschedule",
  });

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setMode(null);
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const proposal = v.pendingReschedule;
  return (
    <>
      {v.status === "requested" && (
        <StatusBadge tone="pending" icon={Info}>
          Menunggu konfirmasimu
        </StatusBadge>
      )}
      {v.status === "confirmed" && (
        <StatusBadge tone="success" icon={Check}>
          Dikonfirmasi
        </StatusBadge>
      )}
      {v.status === "completed" && (
        <StatusBadge tone={v.stayConfirmed ? "success" : "neutral"} icon={Check}>
          {v.stayConfirmed ? "Tinggal dikonfirmasi" : "Selesai"}
        </StatusBadge>
      )}
      {(v.status === "no_show" || v.status === "cancelled") && (
        <StatusBadge tone="neutral" icon={X}>
          {v.status === "no_show" ? "Nggak datang" : "Dibatalkan"}
        </StatusBadge>
      )}
      <h2 className="text-ink text-xl leading-7 font-semibold">{v.tenant.displayName}</h2>
      <ul className="flex flex-col gap-3">
        <li className="text-ink-soft flex items-center gap-3 text-sm">
          <Calendar size={18} aria-hidden />
          {dateLabel(v.start)}
        </li>
        <li className="text-ink-soft flex items-center gap-3 text-sm">
          <Clock size={18} aria-hidden />
          {timeLabel(v.start)} sampai {timeLabel(v.end)}
        </li>
        <li className="text-ink-soft flex items-center gap-3 text-sm">
          <House size={18} aria-hidden />
          {v.listing.title}
        </li>
        {v.inquiryId && (
          <li className="text-ink-soft flex items-center gap-3 text-sm">
            <Chat size={18} aria-hidden />
            <Link href="/pemilik/pesan" className="underline">
              Dari percakapan
            </Link>
          </li>
        )}
      </ul>
      {v.note && <p className="bg-cream text-ink-soft rounded-md p-3 text-sm">“{v.note}”</p>}

      {proposal && upcoming && (
        <Alert
          tone="info"
          title={proposal.proposedBy === "tenant" ? "Penyewa usul jam baru" : "Kamu usul jam baru"}
        >
          {fullLabel(proposal.start)}
          {proposal.proposedBy === "owner" && ". Nunggu jawaban penyewa."}
        </Alert>
      )}

      {upcoming && proposal?.proposedBy === "tenant" && (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => apiSend("PATCH", `/viewings/${v.id}/reschedule`, { accept: true }))
            }
            className={buttonVariants()}
          >
            Terima jam baru
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => apiSend("PATCH", `/viewings/${v.id}/reschedule`, { accept: false }))
            }
            className={buttonVariants({ variant: "outline" })}
          >
            Tolak
          </button>
        </div>
      )}

      {upcoming && v.status === "requested" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => apiSend("PATCH", `/viewings/${v.id}/confirm`))}
          className={buttonVariants({ size: "lg" })}
        >
          <Check aria-hidden />
          Konfirmasi viewing
        </button>
      )}
      {upcoming && !proposal && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setMode(mode === "reschedule" ? null : "reschedule")}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Tawarkan jam lain
        </button>
      )}
      {mode === "reschedule" && (
        <div className="flex flex-col gap-2">
          <label className="text-ink text-sm font-medium">
            Jam baru
            <select
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="border-border-strong mt-2 h-11 w-full rounded-md border px-3 text-sm"
            >
              <option value="">
                {slots.isPending ? "Memuat jam kosong…" : "Pilih jam kosong"}
              </option>
              {(slots.data?.slots ?? []).map((s) => (
                <option key={s.start} value={s.start}>
                  {fullLabel(s.start)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy || !newStart}
            onClick={() => run(() => apiPost(`/viewings/${v.id}/reschedule`, { start: newStart }))}
            className={buttonVariants()}
          >
            Kirim usulan
          </button>
        </div>
      )}
      {upcoming &&
        (mode === "cancel" ? (
          <div className="flex items-center gap-2">
            <span className="text-ink-soft text-xs">Yakin batalkan?</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => apiSend("PATCH", `/viewings/${v.id}/cancel`, {}))}
              className={buttonVariants({ variant: "destructive", size: "sm" })}
            >
              Ya, batalkan
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMode("cancel")}
            className={buttonVariants({ variant: "ghost" })}
          >
            Batalkan viewing
          </button>
        ))}

      {v.status === "completed" && !v.stayConfirmed && (
        <>
          {mode === "stay" ? (
            <div className="flex flex-col gap-2">
              <label className="text-ink text-sm font-medium">
                Mulai ngekos
                <input
                  type="month"
                  value={stayStart}
                  onChange={(e) => setStayStart(e.target.value)}
                  className="border-border-strong mt-2 h-11 w-full rounded-md border px-3 text-sm"
                />
              </label>
              <label className="text-ink text-sm font-medium">
                Selesai (kosongkan kalau masih tinggal)
                <input
                  type="month"
                  value={stayEnd}
                  onChange={(e) => setStayEnd(e.target.value)}
                  className="border-border-strong mt-2 h-11 w-full rounded-md border px-3 text-sm"
                />
              </label>
              <button
                type="button"
                disabled={busy || !stayStart}
                onClick={() =>
                  run(() =>
                    apiPost(`/viewings/${v.id}/stay`, { stayStart, stayEnd: stayEnd || null }),
                  )
                }
                className={buttonVariants()}
              >
                Simpan
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMode("stay")}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Konfirmasi tinggal
            </button>
          )}
          {withinNoShow && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => apiSend("PATCH", `/viewings/${v.id}/outcome`, { outcome: "no_show" }))
              }
              className={buttonVariants({ variant: "ghost" })}
            >
              Tandai nggak datang
            </button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sogan text-xs">
          {error}
        </p>
      )}
    </>
  );
}
