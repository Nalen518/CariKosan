import type { Metadata } from "next";
import { LockKey } from "@phosphor-icons/react/dist/ssr";
import { FilterPills, PageTitle } from "@/components/admin-parts";
import { ConsoleShell } from "@/components/console-shell";

// Audit Log (no Figma; built from the SRD). FR-MOD-04: every admin decision and every view of KTP data,
// append-only, with actor, time, target and reason. API ADM-12 (filters actorId, targetType, from, to). Read-only.
export const metadata: Metadata = { title: "Audit Log" };

const entries = [
  [
    "2 Des 2026, 10.42",
    "Admin CariKosan",
    "Menolak listing",
    "Listing · Kos Anggrek Sagan",
    "Foto tidak sesuai dengan alamat",
  ],
  [
    "2 Des 2026, 10.15",
    "Admin CariKosan",
    "Menyetujui verifikasi",
    "Verifikasi · Sri Rahayu",
    "NIK dan nama cocok, tanggal lahir dicek manual",
  ],
  ["2 Des 2026, 10.09", "Admin CariKosan", "Melihat data KTP", "Verifikasi · Sri Rahayu", "—"],
  [
    "1 Des 2026, 16.30",
    "Admin CariKosan",
    "Membatasi akun",
    "Pengguna · Bu Lastri",
    "Harga menyesatkan, 3 pelapor",
  ],
  [
    "1 Des 2026, 15.02",
    "Admin CariKosan",
    "Memperingatkan dari log AI",
    "Log AI · #a81f",
    "Mencoba prompt injection",
  ],
  [
    "1 Des 2026, 13.48",
    "Admin CariKosan",
    "Menyelesaikan laporan",
    "Laporan · Kos Mawar Pogung",
    "Tidak ada pelanggaran",
  ],
] as const;

const field =
  "border-border-strong bg-background text-ink focus:border-ring h-10 rounded-md border px-3 text-sm outline-none";

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/audit">
      <PageTitle
        title="Audit log"
        sub="Semua keputusan admin dan setiap kali data KTP dilihat. Terbaru di atas."
      />
      <div className="flex flex-wrap items-end gap-3">
        <FilterPills items={["Semua", "Listing", "Verifikasi", "Laporan", "Log AI", "Pengguna"]} />
        <div className="ml-auto flex items-end gap-2">
          <label className="text-ink-soft flex flex-col gap-1 text-xs">
            Dari
            <input type="date" className={field} />
          </label>
          <label className="text-ink-soft flex flex-col gap-1 text-xs">
            Sampai
            <input type="date" className={field} />
          </label>
        </div>
      </div>
      <div className="bg-background overflow-hidden rounded-lg border">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-cream text-muted-foreground text-xs">
            <tr>
              {["Waktu", "Admin", "Tindakan", "Target", "Alasan"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&>tr]:border-t">
            {entries.map(([at, actor, action, target, reason]) => (
              <tr key={at}>
                <td className="text-ink-soft whitespace-nowrap">{at}</td>
                <td className="text-ink-soft">{actor}</td>
                <td className="text-ink font-semibold">{action}</td>
                <td className="text-ink-soft">{target}</td>
                <td className="text-ink-soft">{reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        <LockKey size={16} aria-hidden />
        Catatan audit hanya bisa dibaca. Tidak bisa diubah atau dihapus, termasuk oleh admin.
      </p>
    </ConsoleShell>
  );
}
