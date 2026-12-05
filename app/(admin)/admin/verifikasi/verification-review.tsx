"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, IdentificationCard, Info, Warning, X } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiSend } from "@/lib/api-client";
import {
  OCR_CONFIDENCE_THRESHOLD,
  type AdminVerificationDetail,
} from "@/lib/contracts/verification";
import { dateLabel, timeLabel } from "@/lib/format-date";

// Figma 09 Admin Verification (Verification Review) + Figma 32 (decided state). FR-VER-03 (low
// confidence → manual, never auto-reject), FR-VER-04 (OCR fields beside the KTP photo, confidence,
// approve/reject + rationale ≥ 10), FR-VER-05 (KTP + OCR data gone after the decision), FR-MOD-04.
// API ADM-04 (each load is audited as verification.viewed, so it is fetched once and never cached
// or refetched), ADM-05. Never log these values.

const card = "bg-background rounded-lg border p-4 sm:p-6";

/** Figma shows the NIK with the third block hidden: "3404 1252 •••• 0003". */
function maskNik(nik: string): string {
  const d = nik.replace(/\D/g, "");
  if (d.length !== 16) return nik;
  return `${d.slice(0, 4)} ${d.slice(4, 8)} •••• ${d.slice(12)}`;
}

export function VerificationReview({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ["admin", "verification", id],
    queryFn: () => apiGet<AdminVerificationDetail>(`/admin/verifications/${id}`),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const [rationale, setRationale] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (detail.isPending) return <p className="text-ink-soft text-sm">Memuat…</p>;
  if (detail.isError || !detail.data) {
    return (
      <Alert tone="warning" title="Verifikasi nggak ketemu">
        <Link href="/admin/verifikasi" className="underline">
          Kembali ke antrean
        </Link>
      </Alert>
    );
  }
  const v = detail.data;
  const decided = v.status !== "pending_review";
  const name = v.owner.displayName ?? "Pemilik";
  const overall = v.confidence ? Math.round(v.confidence.overall * 100) : null;
  const fields = v.confidence
    ? [
        {
          label: "NIK",
          ocr: v.fields.nik ? maskNik(v.fields.nik) : "–",
          confidence: v.confidence.nik,
        },
        { label: "Nama", ocr: v.fields.name ?? "–", confidence: v.confidence.name },
        { label: "Tgl lahir", ocr: v.fields.dob ?? "–", confidence: v.confidence.dob },
      ]
    : [];

  async function decide(decision: "approve" | "reject") {
    if (rationale.trim().length < 10) {
      setError("Alasan wajib, minimal 10 karakter.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiSend("PATCH", `/admin/verifications/${id}/decision`, {
        decision,
        rationale: rationale.trim(),
      });
      // The decision deletes the KTP image + OCR fields; reload shows the decided state (Figma 32).
      await queryClient.invalidateQueries({ queryKey: ["admin", "verification", id] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "verifications"] });
      void queryClient.invalidateQueries({ queryKey: ["console-count"] });
    } catch (err) {
      setError(
        err instanceof ApiProblem && err.problem.code === "INVALID_STATE"
          ? "Sudah diputuskan admin lain. Muat ulang halaman."
          : "Belum berhasil. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {decided && (
        <Alert
          tone={v.status === "approved" ? "success" : "warning"}
          title={
            v.status === "approved" ? `${name} sudah terverifikasi` : `Verifikasi ${name} ditolak`
          }
        >
          {v.status === "approved"
            ? "Badge Terverifikasi aktif di semua kamarnya. Pemilik sudah dapat notifikasi."
            : "Pemilik sudah dapat notifikasi dan bisa mengirim ulang."}
        </Alert>
      )}
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <h1 className="page-title">Verifikasi pemilik: {name}</h1>
          {v.status === "pending_review" ? (
            <StatusBadge tone="pending" icon={Info}>
              Menunggu dicek
            </StatusBadge>
          ) : v.status === "approved" ? (
            <StatusBadge tone="success" icon={Check}>
              Disetujui
            </StatusBadge>
          ) : (
            <StatusBadge tone="danger" icon={X}>
              Ditolak
            </StatusBadge>
          )}
        </div>
        <p className="text-ink-soft text-sm">
          Masuk {dateLabel(v.submittedAt)}, {timeLabel(v.submittedAt)}.
          {v.ocrStatus === "failed" && " OCR gagal membaca, cek manual dari foto."}
        </p>
      </div>

      {decided ? (
        <>
          <section className={card}>
            <p className="bg-muted text-ink-soft grid h-40 place-items-center rounded-[12px] text-sm font-semibold">
              Foto KTP dan data OCR sudah dihapus
            </p>
          </section>
          <section className={`${card} flex flex-col gap-2`}>
            <h2 className="text-ink font-semibold">
              Keputusan: {v.status === "approved" ? "disetujui" : "ditolak"}
            </h2>
            {v.rationale && <p className="text-ink-soft text-sm">Alasan: {v.rationale}</p>}
            {v.decidedAt && (
              <p className="text-muted-foreground text-xs">
                {dateLabel(v.decidedAt)}, {timeLabel(v.decidedAt)}. Tercatat di audit trail.
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-start">
            <section className={`${card} flex w-full flex-col gap-4 lg:w-[500px]`}>
              <h2 className="text-ink text-xl leading-7 font-semibold">Foto KTP asli</h2>
              {v.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not cached
                <img
                  src={v.imageUrl}
                  alt={`Foto KTP ${name}`}
                  referrerPolicy="no-referrer"
                  className="bg-placeholder max-h-[320px] w-full rounded-[12px] object-contain"
                />
              ) : (
                <div className="bg-placeholder grid h-[286px] place-items-center rounded-[12px]">
                  <IdentificationCard
                    size={56}
                    className="text-icon"
                    aria-label="Foto KTP nggak tersedia"
                  />
                </div>
              )}
              <p className="text-ink-soft flex items-center gap-2 text-xs">
                <Eye size={18} aria-hidden />
                Link foto berlaku 5 menit. Jangan disimpan atau di-screenshot.
              </p>
            </section>

            <section className={`${card} flex flex-1 flex-col gap-4`}>
              <h2 className="text-ink text-xl leading-7 font-semibold">Hasil baca OCR</h2>
              {overall === null ? (
                <p className="text-sogan-text text-sm">
                  OCR nggak menghasilkan data. Cocokkan langsung dari foto, jangan langsung tolak.
                </p>
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    <p className="flex justify-between text-sm">
                      <span className="text-ink-soft font-medium">Kepercayaan OCR</span>
                      <span
                        className={
                          overall >= OCR_CONFIDENCE_THRESHOLD * 100
                            ? "text-success font-semibold"
                            : "text-sogan-text font-semibold"
                        }
                      >
                        {overall}% {overall >= OCR_CONFIDENCE_THRESHOLD * 100 ? "Tinggi" : "Sedang"}
                      </span>
                    </p>
                    <div className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden>
                      <div
                        className="bg-sogan h-full rounded-full"
                        style={{ width: `${overall}%` }}
                      />
                    </div>
                    <p className="text-muted-foreground text-xs">
                      Cek manual, nggak ditolak otomatis
                    </p>
                  </div>
                  <div className="overflow-x-auto rounded-[12px] border">
                    <table className="w-full min-w-[480px] border-collapse text-left">
                      <thead className="bg-cream text-muted-foreground text-xs">
                        <tr>
                          <th scope="col" className="w-[100px] py-3 pl-4 font-medium">
                            Data
                          </th>
                          <th scope="col" className="w-[170px] py-3 font-medium">
                            Hasil OCR
                          </th>
                          <th scope="col" className="w-[110px] py-3 font-medium">
                            Kepercayaan
                          </th>
                          <th scope="col" className="py-3 pr-4 font-medium">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="text-ink text-sm [&>tr]:border-t">
                        {fields.map((f) => {
                          const ok = f.confidence >= OCR_CONFIDENCE_THRESHOLD;
                          return (
                            <tr key={f.label} className={ok ? undefined : "bg-sogan-subtle"}>
                              <th scope="row" className="text-ink-soft py-3 pl-4 font-semibold">
                                {f.label}
                              </th>
                              <td>{f.ocr}</td>
                              <td>{Math.round(f.confidence * 100)}%</td>
                              <td className="pr-4">
                                {ok ? (
                                  <span className="text-success flex items-center gap-1.5 text-xs font-medium">
                                    <Check size={16} className="text-success-icon" aria-hidden />
                                    Terbaca jelas
                                  </span>
                                ) : (
                                  <span className="text-sogan-text flex items-center gap-1.5 text-xs font-medium">
                                    <Warning size={16} className="text-sogan" aria-hidden />
                                    Cek manual
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </div>

          <section className={`${card} flex items-end gap-4`} aria-label="Keputusan">
            <div className="flex flex-1 flex-col gap-2">
              <label htmlFor="rationale" className="text-ink text-sm font-medium">
                Alasan keputusan (wajib)
              </label>
              <input
                id="rationale"
                required
                minLength={10}
                maxLength={1000}
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                aria-describedby="rationale-help"
                placeholder="Nama, NIK, dan foto cocok. Tgl lahir dicek manual, sesuai."
                className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none"
              />
              <p id="rationale-help" className="text-muted-foreground text-xs">
                Dicatat di audit trail. Foto KTP dan data OCR dihapus setelah keputusan.
              </p>
              {error && (
                <p role="alert" className="text-sogan text-xs">
                  {error}
                </p>
              )}
            </div>
            <div className="mb-6 flex flex-wrap gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => decide("reject")}
                className={buttonVariants({ variant: "destructive", size: "lg" })}
              >
                <X aria-hidden />
                Tolak
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decide("approve")}
                className={buttonVariants({ size: "lg" })}
              >
                <Check aria-hidden />
                Setujui
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
