import type { Metadata } from "next";
import Link from "next/link";
import { Check, Eye, IdentificationCard, Info, Warning, X } from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 09 Admin Verification (Verification Review). FR-VER-03 (low confidence → manual, never auto-reject),
// FR-VER-04 (OCR fields beside KTP photo, confidence, Approve/Reject + required rationale), FR-MOD-04 (audit).
// API ADM-04 (view), ADM-05 (decision: rationale ≥ 10 chars, then KTP + OCR fields deleted).
// Per SRD §6.1 (decided 19 Nov 2026) profiles hold no NIK/DOB, so instead of Figma's "Data akun" column the
// table shows ADM-04's per-field confidence; fields under the OI-2 default threshold (0.80) need a manual check.
// Mockup: Figma persona values only; never log or cache real KTP data here.
export const metadata: Metadata = { title: "Verifikasi Pemilik" };

const LOW_CONFIDENCE = 0.8; // OI-2 default
const fields = [
  { label: "NIK", ocr: "3404 1252 •••• 0003", confidence: 0.97 },
  { label: "Nama", ocr: "SRI RAHAYU", confidence: 0.88 },
  { label: "Tgl lahir", ocr: "12-O4-1974", confidence: 0.41 },
];
const confidence = 68;

const card = "bg-background rounded-lg border p-6";

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/verifikasi">
      <Link
        href="/admin/verifikasi"
        className={`${buttonVariants({ variant: "ghost" })} self-start`}
      >
        Antrean verifikasi (4)
      </Link>

      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
            Verifikasi pemilik: Sri Rahayu
          </h1>
          <StatusBadge tone="pending" icon={Info}>
            Menunggu dicek
          </StatusBadge>
        </div>
        <p className="text-ink-soft text-sm">
          Masuk 28 Okt 2026, 14.20. Kos Melati Sagan, 6 kamar.
        </p>
      </div>

      <div className="flex items-start gap-6">
        <section className={`${card} flex w-[500px] flex-col gap-4`}>
          <h2 className="text-ink text-xl leading-7 font-semibold">Foto KTP asli</h2>
          {/* shortcut: placeholder; ADM-04 gives a signed image URL valid ≤ 5 minutes */}
          <div className="bg-placeholder grid h-[286px] place-items-center rounded-[12px]">
            <IdentificationCard size={56} className="text-icon" aria-label="Foto KTP" />
          </div>
          <p className="text-ink-soft flex items-center gap-2 text-xs">
            <Eye size={18} aria-hidden />
            Link foto berlaku 5 menit. Jangan disimpan atau di-screenshot.
          </p>
        </section>

        <section className={`${card} flex flex-1 flex-col gap-4`}>
          <h2 className="text-ink text-xl leading-7 font-semibold">Hasil baca OCR</h2>
          <div className="flex flex-col gap-2">
            <p className="flex justify-between text-sm">
              <span className="text-ink-soft font-medium">Kepercayaan OCR</span>
              <span className="text-sogan-text font-semibold">{confidence}% Sedang</span>
            </p>
            <div className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden>
              <div className="bg-sogan h-full rounded-full" style={{ width: `${confidence}%` }} />
            </div>
            <p className="text-muted-foreground text-xs">Cek manual, nggak ditolak otomatis</p>
          </div>
          <div className="overflow-hidden rounded-[12px] border">
            <table className="w-full border-collapse text-left">
              <thead className="bg-cream text-muted-foreground text-xs">
                <tr>
                  <th scope="col" className="w-[100px] py-3 pl-4 font-medium">
                    Data
                  </th>
                  <th scope="col" className="w-[150px] py-3 font-medium">
                    Hasil OCR
                  </th>
                  <th scope="col" className="w-[150px] py-3 font-medium">
                    Kepercayaan
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="text-ink text-sm [&>tr]:border-t">
                {fields.map((f) => (
                  <tr
                    key={f.label}
                    className={f.confidence < LOW_CONFIDENCE ? "bg-sogan-subtle" : undefined}
                  >
                    <th scope="row" className="text-ink-soft py-3 pl-4 font-semibold">
                      {f.label}
                    </th>
                    <td>{f.ocr}</td>
                    <td>{Math.round(f.confidence * 100)}%</td>
                    <td className="pr-4">
                      {f.confidence >= LOW_CONFIDENCE ? (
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
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sogan-text text-xs">
            Huruf &quot;O&quot; terbaca di tanggal lahir. Cocokkan dengan foto, jangan langsung
            tolak.
          </p>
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
            aria-describedby="rationale-help"
            placeholder="Nama, NIK, dan foto cocok. Tgl lahir dicek manual, sesuai."
            className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none"
          />
          <p id="rationale-help" className="text-muted-foreground text-xs">
            Dicatat di audit trail. Foto KTP dan data OCR dihapus setelah keputusan.
          </p>
        </div>
        <div className="mb-6 flex gap-4">
          <button type="button" className={buttonVariants({ variant: "destructive", size: "lg" })}>
            <X aria-hidden />
            Tolak
          </button>
          <button type="button" className={buttonVariants({ size: "lg" })}>
            <Check aria-hidden />
            Setujui
          </button>
        </div>
      </section>
    </ConsoleShell>
  );
}
