import type { Metadata } from "next";
import { Info, ShieldWarning, User, X } from "@phosphor-icons/react/dist/ssr";
import { FilterPills, NoteField, PageTitle, panel, row, rowActive } from "@/components/admin-parts";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 29 Admin Reports. FR-RPT-02/03, FR-MOD-05. API ADM-06, ADM-07 (outcome + note, listing and
// owner actions). Follows the contract over Figma: RPT-01 reasons only, status open/resolved (no
// "investigating"), no "system signals".
export const metadata: Metadata = { title: "Laporan" };

const reports = [
  {
    name: "Kos Pak Darmo",
    meta: "1 pelapor, 2 hari lalu",
    tone: "neutral",
    icon: User,
    reason: "Pemilik nggak bisa dihubungi",
  },
  {
    name: "Kos Mawar Jakal, Kamar 2",
    meta: "1 pelapor, 6 jam lalu",
    tone: "pending",
    icon: Info,
    reason: "Foto nggak sesuai",
  },
  {
    name: "Kos Anggrek Sagan",
    meta: "3 pelapor, 1 jam lalu",
    tone: "danger",
    icon: X,
    reason: "Harga menyesatkan",
  },
] as const;

const SELECTED = 2; // the report shown in the detail panel

const entries = [
  ["Pelapor 1, 6 Nov", "Pemilik minta DP Rp500.000 ke rekening pribadi sebelum viewing."],
  ["Pelapor 2, 6 Nov", "Harga di chat lebih mahal dari yang tertulis."],
  ["Pelapor 3, 7 Nov", "Ternyata listrik bayar sendiri, padahal tertulis termasuk."],
];

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/laporan">
      <PageTitle
        title="Laporan listing"
        sub="3 laporan baru. Pelapor dikabari setelah laporan ditutup."
      />
      <FilterPills items={["Baru (3)", "Selesai"]} />
      <div className="flex items-start gap-5">
        <ul className="bg-background flex-1 overflow-hidden rounded-lg border">
          {reports.map((r, i) => (
            <li key={r.name}>
              <button
                type="button"
                aria-current={i === SELECTED ? "true" : undefined}
                className={`${row} ${i === SELECTED ? rowActive : ""}`}
              >
                <span className="bg-placeholder h-11 w-14 shrink-0 rounded-[8px]" />
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-ink text-sm font-semibold">{r.name}</span>
                  <span className="text-muted-foreground text-xs">{r.meta}</span>
                </span>
                <StatusBadge tone={r.tone} icon={r.icon}>
                  {r.reason}
                </StatusBadge>
              </button>
            </li>
          ))}
        </ul>

        <section className={`${panel} w-[460px]`}>
          <div className="flex items-center justify-between">
            <h2 className="text-ink text-xl leading-7 font-semibold">Kos Anggrek Sagan</h2>
            <StatusBadge tone="neutral" icon={ShieldWarning}>
              Belum diverifikasi
            </StatusBadge>
          </div>
          <p className="text-ink-soft text-sm">Pemilik: Rudi (belum verifikasi KTP)</p>
          <h3 className="text-ink text-sm font-semibold">Isi laporan</h3>
          <ul className="flex flex-col gap-3.5">
            {entries.map(([who, text]) => (
              <li key={who} className="bg-cream rounded-md p-3">
                <p className="text-muted-foreground text-xs">{who}</p>
                <p className="text-ink text-sm">{text}</p>
              </li>
            ))}
          </ul>
          <NoteField
            label="Catatan keputusan (wajib)"
            placeholder="Misal: harga terbukti beda, listing diturunkan"
          />
          <div className="flex gap-2">
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              Peringatkan
            </button>
            <button type="button" className={buttonVariants({ variant: "ghost" })}>
              Tutup, nggak melanggar
            </button>
            <button type="button" className={buttonVariants({ variant: "destructive" })}>
              <X aria-hidden />
              Turunkan
            </button>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
