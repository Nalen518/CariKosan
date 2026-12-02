import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, Check, Info, Warning } from "@phosphor-icons/react/dist/ssr";
import { Alert } from "@/components/alert";
import { FilterPills, PageTitle } from "@/components/admin-parts";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";

// Owner Verification Queue (no Figma; built from the SRD). FR-VER-02/03, FR-MOD-01/05. API ADM-03.
// Oldest first. No NIK/name/DOB here: KTP data is only shown on the review page (ADM-04).
export const metadata: Metadata = { title: "Verifikasi Pemilik" };

const ocr = {
  ok: (
    <StatusBadge tone="success" icon={Check}>
      Terbaca
    </StatusBadge>
  ),
  low_confidence: (
    <StatusBadge tone="pending" icon={Info}>
      Keyakinan rendah
    </StatusBadge>
  ),
  failed: (
    <StatusBadge tone="neutral" icon={Warning}>
      Gagal dibaca
    </StatusBadge>
  ),
};
const queue = [
  ["1", "Sri Rahayu", "28 Okt 2026, 14.20", "low_confidence"],
  ["2", "Pak Darto", "29 Okt 2026, 09.05", "ok"],
  ["3", "Bu Wening", "30 Okt 2026, 16.40", "failed"],
  ["4", "Hendra S.", "31 Okt 2026, 11.15", "ok"],
] as const;

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/verifikasi">
      <PageTitle
        title="Verifikasi pemilik"
        sub="4 KTP menunggu ditinjau. Yang paling lama masuk ada di atas."
      />
      <FilterPills items={["Menunggu (4)", "Disetujui", "Ditolak"]} />
      <div className="bg-background overflow-hidden rounded-lg border">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-cream text-muted-foreground text-xs">
            <tr>
              {["Pemilik", "Masuk", "Hasil OCR", ""].map((h, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-medium">
                  {h || <span className="sr-only">Aksi</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&>tr]:border-t">
            {queue.map(([id, name, at, status]) => (
              <tr key={id} className="hover:bg-cream">
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <span className="bg-muted text-ink-soft grid size-9 place-items-center rounded-full text-xs">
                      {name[0]}
                    </span>
                    <span className="text-ink font-semibold">{name}</span>
                  </span>
                </td>
                <td className="text-ink-soft px-4">{at}</td>
                <td className="px-4">{ocr[status]}</td>
                <td className="px-4 text-right">
                  <Link
                    href={`/admin/verifikasi/${id}`}
                    className="text-primary inline-flex items-center gap-1 font-semibold hover:underline"
                  >
                    Tinjau
                    <span className="sr-only"> {name}</span>
                    <CaretRight size={14} aria-hidden />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Alert tone="info" title="OCR hanya membantu">
        KTP yang gagal dibaca atau keyakinannya rendah tetap masuk antrean untuk dicek manual.
        Pemilik tidak pernah ditolak hanya karena OCR. Foto dan data KTP dihapus begitu Anda
        memutuskan.
      </Alert>
    </ConsoleShell>
  );
}
