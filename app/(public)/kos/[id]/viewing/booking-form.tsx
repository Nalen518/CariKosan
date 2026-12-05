"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PaperPlaneRight } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost } from "@/lib/api-client";
import type { Slot, Viewing } from "@/lib/contracts/viewings";
import { timeLabel, wibDate } from "@/lib/format-date";

const option =
  "border-border-strong bg-background text-ink has-checked:border-primary has-checked:bg-primary has-focus-visible:ring-ring flex cursor-pointer items-center justify-center rounded-md border has-checked:text-white has-focus-visible:ring-2";

const dayFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "short" });
const dateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
});
const longFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "short",
});

const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: "Jam itu baru aja diambil orang lain. Pilih jam lain ya.",
  ACCOUNT_RESTRICTED: "Akunmu sedang dibatasi, jadi belum bisa booking viewing.",
  INVALID_STATE: "Viewing ini sudah nggak bisa diatur ulang.",
};

/**
 * FR-VIEW-01/02: free slots for the next 14 days (VW-01) and booking (VW-02, Idempotency-Key §1.8).
 * With `rescheduleId` the same picker proposes a new time for an existing viewing (VW-07).
 */
export function BookingForm({
  listingId,
  rescheduleId,
}: {
  listingId: string;
  rescheduleId?: string;
}) {
  const router = useRouter();
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [key] = useState(() => crypto.randomUUID());

  const slots = useQuery({
    queryKey: ["slots", listingId],
    queryFn: () => apiGet<{ slotMinutes: number; slots: Slot[] }>(`/listings/${listingId}/slots`),
  });

  const byDay = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots.data?.slots ?? []) {
      const d = wibDate(s.start);
      map.set(d, [...(map.get(d) ?? []), s]);
    }
    return map;
  }, [slots.data]);
  const days = [...byDay.keys()];
  const activeDay = day ?? days[0] ?? null;
  const daySlots = activeDay ? (byDay.get(activeDay) ?? []) : [];

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!start) {
      setError("Pilih jamnya dulu.");
      return;
    }
    const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      if (rescheduleId) {
        await apiPost(`/viewings/${rescheduleId}/reschedule`, { start });
        router.push("/akun/viewing");
        router.refresh();
      } else {
        const viewing = await apiPost<Viewing>(
          "/viewings",
          { listingId, start, ...(note && { note }) },
          { "Idempotency-Key": key },
        );
        router.push(`/kos/${listingId}/viewing/terkirim?viewing=${viewing.id}`);
      }
    } catch (err) {
      const code = err instanceof ApiProblem ? err.problem.code : "";
      setError(MESSAGES[code] ?? "Permintaan belum terkirim. Coba lagi.");
      if (code === "SLOT_TAKEN") {
        setStart(null);
        void slots.refetch();
      }
      setBusy(false);
    }
  }

  if (slots.isPending) return <p className="text-ink-soft text-sm">Memuat jadwal…</p>;
  if (slots.isError) {
    return (
      <Alert tone="warning" title="Jadwal belum bisa dimuat">
        Coba tutup lalu buka lagi.
      </Alert>
    );
  }
  if (!days.length) {
    return (
      <Alert tone="info" title="Belum ada jadwal kosong">
        Pemilik belum membuka jam viewing untuk 2 minggu ke depan. Coba tanya pemilik dulu.
      </Alert>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 font-semibold">Pilih tanggal</legend>
        <div className="flex flex-wrap gap-2">
          {days.map((d) => {
            const first = byDay.get(d)![0]!.start;
            return (
              <label key={d} className={`${option} group w-[76px] flex-col gap-0.5 py-2.5`}>
                <input
                  type="radio"
                  name="date"
                  value={d}
                  checked={d === activeDay}
                  onChange={() => {
                    setDay(d);
                    setStart(null);
                  }}
                  className="sr-only"
                />
                <span className="text-ink-soft text-xs group-has-checked:text-white">
                  {dayFmt.format(new Date(first))}
                </span>
                <span className="text-sm font-semibold">{dateFmt.format(new Date(first))}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-ink mb-3 font-semibold">
          Pilih jam ({daySlots[0] ? longFmt.format(new Date(daySlots[0].start)) : ""})
        </legend>
        <div className="flex flex-wrap gap-2">
          {daySlots.map((s) => (
            <label
              key={s.start}
              className={`${option} h-10 w-[130px] text-sm font-medium has-checked:font-semibold`}
            >
              <input
                type="radio"
                name="time"
                value={s.start}
                checked={start === s.start}
                onChange={() => setStart(s.start)}
                className="sr-only"
              />
              {timeLabel(s.start)}
            </label>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          Cuma jam yang masih kosong yang ditampilkan (paling cepat 2 jam dari sekarang).
        </p>
      </fieldset>

      {!rescheduleId && (
        <div className="flex flex-col gap-2">
          <label htmlFor="note" className="text-ink text-sm font-medium">
            Catatan untuk pemilik (opsional)
          </label>
          <input
            id="note"
            name="note"
            maxLength={500}
            aria-describedby="note-help"
            placeholder="Mau lihat kamar yang di lantai 2"
            className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none"
          />
          <p id="note-help" className="text-muted-foreground text-xs">
            Jangan tulis nomor HP di sini.
          </p>
        </div>
      )}

      <Alert tone="info" title="Pemilik konfirmasi maksimal 24 jam">
        Kalau belum dikonfirmasi, kami kasih tahu dan tawarkan jam lain.
      </Alert>

      {error && (
        <Alert tone="warning" title="Belum berhasil" role="alert">
          {error}
        </Alert>
      )}

      <div className="mt-auto flex flex-wrap gap-3">
        <Link
          href={rescheduleId ? "/akun/viewing" : `/kos/${listingId}`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={busy || !start}
          className={`${buttonVariants({ size: "lg" })} flex-1`}
        >
          <PaperPlaneRight aria-hidden />
          {busy ? "Mengirim…" : rescheduleId ? "Usulkan jam baru" : "Kirim permintaan"}
        </button>
      </div>
    </form>
  );
}
