import type { Metadata } from "next";
import { Alert } from "@/components/alert";
import { Suspense } from "react";
import {
  CaretRight,
  Check,
  Eye,
  IdentificationCard,
  Info,
  ShieldCheck,
  ShieldWarning,
  Trash,
} from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import type { VerificationState } from "@/lib/contracts/verification";
import { dateLabel } from "@/lib/format-date";
import { requirePageCaller } from "@/lib/server/page-auth";
import { verificationStatus } from "@/lib/server/services/verification";
import { KtpUpload } from "./ktp-upload";
import { PageLoader } from "@/components/page-loader";

// Figma 08 Owner Verification. FR-VER-01 (consent + upload), FR-VER-03 (manual review, no auto-reject),
// FR-VER-05/07 (deletion, never public), FR-VER-06 (badge on every listing), FR-VER-09 (status).
// API VER-01/02/03. Per VER-01 (decided 19 Nov 2026) no "Ganti foto" while pending: a new upload is only
// allowed when none/rejected. Figma 27 = approved state. The upload form (none/rejected) has no Figma
// frame; it reuses the pending card layout. NIK/name/DOB are never shown here (FR-VER-07).
export const metadata: Metadata = { title: "Status Verifikasi" };

const safety = [
  {
    icon: Eye,
    title: "Cuma admin yang lihat",
    body: "Lewat link khusus yang kedaluwarsa dalam 5 menit.",
  },
  {
    icon: Trash,
    title: "Dihapus setelah keputusan",
    body: "Foto KTP dan hasil bacaannya dihapus otomatis.",
  },
  {
    icon: ShieldCheck,
    title: "NIK nggak pernah tampil",
    body: "Yang publik cuma badge Terverifikasi.",
  },
  {
    icon: Info,
    title: "Foto buram? Tenang",
    body: "Kami cek manual. Kamu nggak langsung ditolak.",
  },
];

const card = "bg-background rounded-lg border p-4 sm:p-6";

type Step = { title: string; note: string; state: "done" | "current" | "todo" };

function steps(v: VerificationState): Step[] {
  const sent = v.submittedAt ? `Dikirim ${dateLabel(v.submittedAt)}` : "Foto KTP + persetujuan";
  const decided = v.decidedAt ? dateLabel(v.decidedAt) : "";
  switch (v.status) {
    case "approved":
      return [
        { title: "Upload KTP", note: sent, state: "done" },
        { title: "Dicek tim CariKosan", note: `Disetujui ${decided}`, state: "done" },
        { title: "Badge aktif", note: "Otomatis di semua kamar", state: "done" },
      ];
    case "pending_review":
      return [
        { title: "Upload KTP", note: sent, state: "done" },
        { title: "Dicek tim CariKosan", note: "1 sampai 2 hari kerja", state: "current" },
        { title: "Badge aktif", note: "Otomatis di semua kamar", state: "todo" },
      ];
    default:
      return [
        { title: "Upload KTP", note: "Foto KTP + persetujuan", state: "current" },
        { title: "Dicek tim CariKosan", note: "1 sampai 2 hari kerja", state: "todo" },
        { title: "Badge aktif", note: "Otomatis di semua kamar", state: "todo" },
      ];
  }
}

async function Status() {
  const caller = await requirePageCaller("/pemilik/verifikasi", "owner");
  const v = await verificationStatus(caller);
  const approved = v.status === "approved";
  const pending = v.status === "pending_review";

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="page-title">Status verifikasi</h1>
        <p className="text-ink-soft text-sm">
          {approved
            ? `Kamu sudah terverifikasi${v.decidedAt ? ` sejak ${dateLabel(v.decidedAt)}` : ""}. Badge tampil di semua kamarmu.`
            : "Cukup sekali. Setelah disetujui, badge Terverifikasi muncul di semua kamarmu."}
        </p>
      </div>

      {approved && (
        <Alert tone="success" title="Selamat, kamu sudah terverifikasi">
          Penyewa sekarang lihat badge Terverifikasi di semua kamarmu.
        </Alert>
      )}
      {v.status === "rejected" && (
        <Alert tone="warning" title="Verifikasi ditolak">
          {v.rejectionReason ?? "Foto KTP belum bisa diverifikasi."} Kirim ulang foto KTP yang jelas
          di bawah.
        </Alert>
      )}

      <ol className="bg-background flex flex-col items-start gap-3 rounded-lg border px-4 py-5 lg:flex-row lg:items-center lg:px-6">
        {steps(v).map((s, i) => (
          <li
            key={s.title}
            aria-current={s.state === "current" ? "step" : undefined}
            className={`flex items-center gap-3 ${i > 0 ? "lg:flex-1" : ""}`}
          >
            {i > 0 && (
              <span
                aria-hidden
                className={`hidden h-0.5 flex-1 lg:block ${s.state === "todo" ? "bg-border" : "bg-primary"}`}
              />
            )}
            <span className="flex items-center gap-3">
              <span
                className={`grid size-9 place-items-center rounded-full text-sm font-semibold ${
                  s.state === "done"
                    ? "bg-success-subtle text-success-icon"
                    : s.state === "current"
                      ? "bg-primary text-white"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {s.state === "done" ? <Check size={18} aria-label="Selesai" /> : i + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span
                  className={`text-sm font-semibold ${s.state === "todo" ? "text-muted-foreground" : "text-ink"}`}
                >
                  {s.title}
                </span>
                <span className="text-muted-foreground text-xs">{s.note}</span>
              </span>
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-start">
        <section className={`${card} flex w-full flex-col gap-4 lg:w-[652px]`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-ink text-xl leading-7 font-semibold">
              {approved ? "KTP kamu" : pending ? "KTP yang kamu kirim" : "Kirim foto KTP"}
            </h2>
            {approved ? (
              <StatusBadge tone="success" icon={ShieldCheck}>
                Terverifikasi
              </StatusBadge>
            ) : pending ? (
              <StatusBadge tone="pending" icon={Info}>
                Menunggu dicek
              </StatusBadge>
            ) : null}
          </div>
          {approved || pending ? (
            <>
              <div className="border-border-strong bg-cream flex items-center gap-4 rounded-[12px] border border-dashed p-4">
                <span className="bg-placeholder grid h-[76px] w-[120px] place-items-center rounded-[8px]">
                  <IdentificationCard size={32} className="text-icon" aria-hidden />
                </span>
                <div className="flex flex-1 flex-col gap-1">
                  <p className="text-ink text-sm font-semibold">
                    {approved ? "Foto KTP sudah dihapus" : "Foto KTP terkirim"}
                  </p>
                  <p className="text-ink-soft text-xs">
                    {approved
                      ? `Dihapus otomatis setelah disetujui${v.decidedAt ? `, ${dateLabel(v.decidedAt)}` : ""}`
                      : v.submittedAt
                        ? `Dikirim ${dateLabel(v.submittedAt)}`
                        : ""}
                  </p>
                </div>
              </div>
              <p className="text-ink-soft flex items-center gap-2 text-sm">
                <Check size={18} className="text-success-icon" aria-hidden />
                Kamu sudah setuju KTP hanya dipakai untuk verifikasi.
              </p>
            </>
          ) : (
            <KtpUpload />
          )}
          <div className="flex flex-col gap-2.5 border-t pt-4">
            <p className="text-ink text-sm font-semibold">
              {approved ? "Tampil di semua kamarmu" : "Yang berubah di listingmu"}
            </p>
            <div className="flex items-center gap-3">
              {!approved && (
                <>
                  <StatusBadge tone="neutral" icon={ShieldWarning}>
                    Belum diverifikasi
                  </StatusBadge>
                  <CaretRight size={18} className="text-icon" aria-label="menjadi" />
                </>
              )}
              <StatusBadge tone="success" icon={ShieldCheck}>
                Terverifikasi
              </StatusBadge>
            </div>
          </div>
        </section>

        <section className={`${card} flex w-full flex-col gap-4 lg:w-[420px]`}>
          <h2 className="text-ink text-xl leading-7 font-semibold">Data KTP kamu aman</h2>
          <ul className="flex flex-col gap-4">
            {safety.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3">
                <Icon size={22} className="text-primary shrink-0" aria-hidden />
                <div className="flex flex-col gap-0.5 text-sm">
                  <p className="text-ink font-semibold">{title}</p>
                  <p className="text-ink-soft">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/verifikasi">
      <Suspense fallback={<PageLoader label="Memuat status…" />}>
        <Status />
      </Suspense>
    </ConsoleShell>
  );
}
