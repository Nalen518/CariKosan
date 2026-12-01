"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Flag } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiPost } from "@/lib/api-client";
import { createReportSchema } from "@/lib/contracts/reports";

// Follows RPT-01 over Figma (decided 19 Nov 2026): the four contract reasons only, no photo upload,
// details required when reason = other.
const reasons = [
  {
    value: "fake_photos",
    title: "Foto nggak sesuai kenyataan",
    hint: "Kamar atau bangunan beda dari foto",
  },
  { value: "misleading_price", title: "Harga menyesatkan", hint: "Ada biaya yang nggak ditulis" },
  {
    value: "owner_unresponsive",
    title: "Pemilik nggak bisa dihubungi",
    hint: "Sudah lebih dari 3 hari",
  },
  { value: "other", title: "Lainnya" },
] as const;

/** RPT-01: report this listing (FR-RPT-01/02), once per click (Idempotency-Key §1.8). */
export function ReportForm({ listingId }: { listingId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [key] = useState(() => crypto.randomUUID());

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const details = String(form.get("details") ?? "").trim();
    const input = createReportSchema.safeParse({
      targetType: "listing",
      targetId: listingId,
      reason: form.get("reason"),
      ...(details && { details }),
    });
    if (!input.success) {
      setError(
        form.get("reason")
          ? "Ceritain singkat masalahnya kalau pilih Lainnya."
          : "Pilih masalahnya dulu.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPost("/reports", input.data, { "Idempotency-Key": key });
      setSent(true);
    } catch (err) {
      const code = err instanceof ApiProblem ? err.problem.code : "";
      setError(
        code === "RATE_LIMITED"
          ? "Kamu sudah banyak melapor hari ini. Coba lagi besok."
          : "Laporan belum terkirim. Coba lagi.",
      );
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success" title="Laporan terkirim">
          Laporanmu sudah masuk ke tim kami. Kamu dapat notifikasi setelah selesai ditinjau.
        </Alert>
        <Link
          href={`/kos/${listingId}`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Kembali ke kos
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
      <fieldset className="flex flex-col gap-3.5">
        <legend className="text-ink mb-3.5 font-semibold">Ada masalah apa?</legend>
        {reasons.map((r) => (
          <label
            key={r.value}
            className="bg-background has-checked:border-primary has-checked:bg-brand-subtle has-focus-visible:ring-ring flex cursor-pointer items-start gap-3 rounded-[12px] border px-3.5 py-2.5 has-checked:border-[1.5px] has-focus-visible:ring-2"
          >
            <input
              type="radio"
              name="reason"
              value={r.value}
              required
              className="accent-primary mt-0.5 size-5 shrink-0"
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-ink text-sm font-semibold">{r.title}</span>
              {"hint" in r && <span className="text-ink-soft text-xs">{r.hint}</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="details" className="text-ink text-sm font-medium">
          Ceritain singkat
        </label>
        <textarea
          id="details"
          name="details"
          maxLength={1000}
          rows={2}
          aria-describedby="details-help"
          placeholder="Kamar mandinya ternyata di luar, di foto kelihatan di dalam."
          className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-16 resize-none rounded-md border px-3.5 py-3 text-sm outline-none"
        />
        <p id="details-help" className="text-muted-foreground text-xs">
          Wajib diisi kalau pilih &quot;Lainnya&quot;.
        </p>
      </div>

      <Alert tone="info" title="Kamu bakal dikabari hasilnya">
        Kami kirim notifikasi setelah laporan selesai ditinjau.
      </Alert>

      {error && (
        <Alert tone="warning" title="Belum berhasil" role="alert">
          {error}
        </Alert>
      )}

      <div className="mt-auto flex gap-3">
        <Link
          href={`/kos/${listingId}`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={busy}
          className={`${buttonVariants({ variant: "destructive", size: "lg" })} flex-1`}
        >
          {busy ? <Check aria-hidden /> : <Flag aria-hidden />}
          {busy ? "Mengirim…" : "Kirim laporan"}
        </button>
      </div>
    </form>
  );
}
