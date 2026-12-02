"use client";

import { useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiSend } from "@/lib/api-client";
import { availabilitySchema, type Availability } from "@/lib/contracts/listings";

// OWN-12: replace weekly viewing hours + blocked dates (D-1: one schedule per owner, all listings).
const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const field = "border-border-strong h-10 rounded-md border px-2 text-sm";

type Row = { on: boolean; start: string; end: string };

export function AvailabilityEditor({
  value,
  onSaved,
  onCancel,
}: {
  value: Availability;
  onSaved: () => void;
  onCancel: () => void;
}) {
  // One range per day keeps the form simple; the API allows more, so extra ranges are kept as-is.
  const [rows, setRows] = useState<Row[]>(() =>
    DAYS.map((_, i) => {
      const w = value.weekly.find((x) => x.weekday === i + 1);
      return { on: Boolean(w), start: w?.start ?? "09:00", end: w?.end ?? "17:00" };
    }),
  );
  const [slotMinutes, setSlotMinutes] = useState(value.slotMinutes);
  const [blocked, setBlocked] = useState<string[]>(value.blockedDates);
  const [newDate, setNewDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extra = value.weekly.filter(
    (w, i, all) => all.findIndex((x) => x.weekday === w.weekday) !== i,
  );

  async function save() {
    const input = availabilitySchema.safeParse({
      slotMinutes,
      weekly: [
        ...rows.flatMap((r, i) => (r.on ? [{ weekday: i + 1, start: r.start, end: r.end }] : [])),
        ...extra,
      ],
      blockedDates: blocked,
    });
    if (!input.success) {
      setError("Jam mulai harus lebih awal dari jam selesai.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiSend("PUT", "/owner/availability", input.data);
      onSaved();
    } catch (err) {
      setError(
        err instanceof ApiProblem && err.problem.errors?.length
          ? "Ada jam yang bertabrakan atau nggak valid."
          : "Belum tersimpan. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-background flex flex-col gap-4 rounded-lg border p-6">
      <h2 className="text-ink text-xl leading-7 font-semibold">Jam tersedia untuk viewing</h2>
      <p className="text-ink-soft text-sm">Berlaku untuk semua kamarmu.</p>
      <ul className="flex flex-col gap-2">
        {DAYS.map((d, i) => (
          <li key={d} className="flex items-center gap-3">
            <label className="flex w-28 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rows[i]!.on}
                onChange={(e) =>
                  setRows(rows.map((r, j) => (j === i ? { ...r, on: e.target.checked } : r)))
                }
                className="accent-primary size-4"
              />
              {d}
            </label>
            <input
              type="time"
              aria-label={`${d} mulai`}
              disabled={!rows[i]!.on}
              value={rows[i]!.start}
              onChange={(e) =>
                setRows(rows.map((r, j) => (j === i ? { ...r, start: e.target.value } : r)))
              }
              className={field}
            />
            <span className="text-ink-soft text-sm">sampai</span>
            <input
              type="time"
              aria-label={`${d} selesai`}
              disabled={!rows[i]!.on}
              value={rows[i]!.end}
              onChange={(e) =>
                setRows(rows.map((r, j) => (j === i ? { ...r, end: e.target.value } : r)))
              }
              className={field}
            />
          </li>
        ))}
      </ul>
      <label className="text-ink flex items-center gap-3 text-sm">
        Lama tiap viewing
        <select
          value={slotMinutes}
          onChange={(e) => setSlotMinutes(Number(e.target.value))}
          className={field}
        >
          {[15, 30, 45, 60, 90, 120].map((m) => (
            <option key={m} value={m}>
              {m} menit
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col gap-2">
        <p className="text-ink text-sm font-medium">Tanggal libur</p>
        <div className="flex flex-wrap gap-2">
          {blocked.map((d) => (
            <span
              key={d}
              className="bg-muted flex items-center gap-1 rounded-full px-3 py-1 text-xs"
            >
              {d}
              <button
                type="button"
                aria-label={`Hapus ${d}`}
                onClick={() => setBlocked(blocked.filter((x) => x !== d))}
              >
                <Trash size={14} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="date"
            aria-label="Tanggal libur"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className={field}
          />
          <button
            type="button"
            disabled={!newDate}
            onClick={() => {
              if (!blocked.includes(newDate)) setBlocked([...blocked, newDate].sort());
              setNewDate("");
            }}
            className={buttonVariants({ variant: "outline" })}
          >
            <Plus aria-hidden />
            Tambah
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sogan text-xs">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={save} className={buttonVariants()}>
          {busy ? "Menyimpan…" : "Simpan jam"}
        </button>
        <button type="button" onClick={onCancel} className={buttonVariants({ variant: "ghost" })}>
          Batal
        </button>
      </div>
    </section>
  );
}
