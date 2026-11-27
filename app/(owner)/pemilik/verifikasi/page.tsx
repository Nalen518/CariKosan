import type { Metadata } from "next";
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

// Figma 08 Owner Verification. FR-VER-01 (consent + upload), FR-VER-03 (manual review, no auto-reject),
// FR-VER-05/07 (deletion, never public), FR-VER-06 (badge on every listing), FR-VER-09 (status). API VER-03.
// Per VER-01 (decided 19 Nov 2026) no "Ganti foto" while pending: a new upload is only allowed when none/rejected.
// Figma 27 = approved state (?status=approved, FR-VER-05/06). Mockup states; NIK/name/DOB are never shown here (FR-VER-07).
export const metadata: Metadata = { title: "Status Verifikasi" };

const steps = [
  { title: "Upload KTP", note: "Selesai 28 Okt", state: "done" },
  { title: "Dicek tim CariKosan", note: "1 sampai 2 hari kerja", state: "current" },
  { title: "Badge aktif", note: "Otomatis di semua kamar", state: "todo" },
] as const;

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

const card = "bg-background rounded-lg border p-6";

function Status({ approved }: { approved: boolean }) {
  const shown = approved
    ? [
        { ...steps[0], state: "done" },
        { ...steps[1], note: "Disetujui 5 Nov", state: "done" },
        { ...steps[2], note: "Aktif di 6 kamar", state: "done" },
      ]
    : steps;
  return (
    <ConsoleShell console="owner" active="/pemilik/verifikasi">
      <div className="flex flex-col gap-1">
        <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
          Status verifikasi
        </h1>
        <p className="text-ink-soft text-sm">
          {approved
            ? "Kamu sudah terverifikasi. Badge tampil di 6 kamarmu sejak 5 Nov 2026."
            : "Cukup sekali. Setelah disetujui, badge Terverifikasi muncul di semua kamarmu."}
        </p>
      </div>

      {approved && (
        <div className="bg-success-subtle flex gap-3 rounded-md px-4 py-3 text-sm">
          <Check size={20} className="text-success-icon shrink-0" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="text-ink font-semibold">Selamat, kamu sudah terverifikasi</p>
            <p className="text-ink-soft">
              Disetujui admin pada 5 Nov 2026. Penyewa sekarang lihat badge Terverifikasi di semua
              kamarmu.
            </p>
          </div>
        </div>
      )}

      <ol className="bg-background flex items-center gap-3 rounded-lg border px-6 py-5">
        {shown.map((s, i) => (
          <li
            key={s.title}
            aria-current={s.state === "current" ? "step" : undefined}
            className={`flex items-center gap-3 ${i > 0 ? "flex-1" : ""}`}
          >
            {i > 0 && (
              <span
                aria-hidden
                className={`h-0.5 flex-1 ${s.state === "todo" ? "bg-border" : "bg-primary"}`}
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

      <div className="flex items-start gap-6">
        <section className={`${card} flex w-[652px] flex-col gap-4`}>
          <div className="flex items-center justify-between">
            <h2 className="text-ink text-xl leading-7 font-semibold">
              {approved ? "KTP kamu" : "KTP yang kamu kirim"}
            </h2>
            {approved ? (
              <StatusBadge tone="success" icon={ShieldCheck}>
                Terverifikasi
              </StatusBadge>
            ) : (
              <StatusBadge tone="pending" icon={Info}>
                Menunggu dicek
              </StatusBadge>
            )}
          </div>
          <div className="border-border-strong bg-cream flex items-center gap-4 rounded-[12px] border border-dashed p-4">
            <span className="bg-placeholder grid h-[76px] w-[120px] place-items-center rounded-[8px]">
              <IdentificationCard size={32} className="text-icon" aria-hidden />
            </span>
            <div className="flex flex-1 flex-col gap-1">
              <p className="text-ink text-sm font-semibold">
                {approved ? "Foto KTP sudah dihapus" : "ktp_sri_rahayu.jpg"}
              </p>
              <p className="text-ink-soft text-xs">
                {approved
                  ? "Dihapus otomatis setelah disetujui, 5 Nov 2026"
                  : "Dikirim 28 Okt 2026, 14.20"}
              </p>
            </div>
          </div>
          <p className="text-ink-soft flex items-center gap-2 text-sm">
            <Check size={18} className="text-success-icon" aria-hidden />
            Kamu sudah setuju KTP hanya dipakai untuk verifikasi.
          </p>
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

        <section className={`${card} flex w-[420px] flex-col gap-4`}>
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
    </ConsoleShell>
  );
}

async function Mode({
  searchParams,
}: {
  searchParams: PageProps<"/pemilik/verifikasi">["searchParams"];
}) {
  const { status } = await searchParams;
  return <Status approved={status === "approved"} />;
}

export default function Page({ searchParams }: PageProps<"/pemilik/verifikasi">) {
  return (
    // Cache Components: request data (searchParams) must be read inside <Suspense>
    <Suspense fallback={<Status approved={false} />}>
      <Mode searchParams={searchParams} />
    </Suspense>
  );
}
