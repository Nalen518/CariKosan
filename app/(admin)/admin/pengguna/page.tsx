import type { Metadata } from "next";
import {
  Check,
  Info,
  LockKey,
  MagnifyingGlass,
  ShieldWarning,
  User,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { FilterPills, NoteField, PageTitle, panel } from "@/components/admin-parts";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 31 Admin Users. FR-MOD-03 (warn/restrict/suspend/restore with reason, D-2). API ADM-10, ADM-11.
// Follows the contract over Figma: account statuses only (active/warned/restricted/suspended), guests are
// not users, no blocked-message or flagged-photo records.
export const metadata: Metadata = { title: "Pengguna" };

const status = {
  active: (
    <StatusBadge tone="success" icon={Check}>
      Aktif
    </StatusBadge>
  ),
  warned: (
    <StatusBadge tone="pending" icon={Info}>
      Diperingatkan
    </StatusBadge>
  ),
  restricted: (
    <StatusBadge tone="danger" icon={X}>
      Dibatasi
    </StatusBadge>
  ),
  suspended: (
    <StatusBadge tone="neutral" icon={User}>
      Ditangguhkan
    </StatusBadge>
  ),
};
const users = [
  ["Rudi", "rudi.kos@gmail.com", "Pemilik", "warned"],
  ["Bu Lastri", "lastri@yahoo.com", "Pemilik", "restricted"],
  ["Andi P.", "andi@mail.ugm.ac.id", "Penyewa", "suspended"],
  ["Keisha Putri", "keisha@mail.ugm.ac.id", "Penyewa", "active"],
] as const;
const facts = [
  ["Bergabung", "29 Okt 2026"],
  ["Listing", "1 (Kos Anggrek Sagan)"],
  ["Laporan masuk", "3"],
];

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/pengguna">
      <PageTitle title="Pengguna" sub="2.140 penyewa, 186 pemilik. 3 akun perlu perhatian." />
      <div className="flex items-center gap-2">
        <label className="border-border-strong bg-background focus-within:border-ring flex h-10 w-[260px] items-center gap-2 rounded-md border px-3">
          <MagnifyingGlass size={18} className="text-icon" aria-hidden />
          <input
            type="search"
            aria-label="Cari nama atau email"
            placeholder="Cari nama atau email"
            className="min-w-0 flex-1 text-sm outline-none"
          />
        </label>
        <FilterPills items={["Semua", "Pemilik", "Penyewa", "Perlu perhatian (3)"]} />
      </div>
      <div className="flex items-start gap-5">
        <div className="bg-background flex-1 overflow-hidden rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-cream text-muted-foreground text-xs">
              <tr>
                {["Pengguna", "Peran", "Status"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              {users.map(([name, email, role, s], i) => (
                <tr key={email} className={i === 0 ? "bg-cream" : undefined}>
                  <td
                    className={`border-l-[3px] px-4 py-3 ${i === 0 ? "border-l-primary" : "border-l-transparent"}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="bg-muted text-ink-soft grid size-9 place-items-center rounded-full text-xs">
                        {name[0]}
                      </span>
                      <span className="flex flex-col">
                        <span className="text-ink font-semibold">{name}</span>
                        <span className="text-muted-foreground text-xs">{email}</span>
                      </span>
                    </span>
                  </td>
                  <td className="text-ink-soft px-4">{role}</td>
                  <td className="px-4">{status[s]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className={`${panel} w-[400px]`}>
          <div className="flex items-center gap-3">
            <span className="bg-muted text-ink-soft grid size-12 place-items-center rounded-full text-sm">
              R
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-ink text-xl leading-7 font-semibold">Rudi</h2>
              <div className="flex gap-1.5">
                <StatusBadge tone="neutral" icon={ShieldWarning}>
                  Belum diverifikasi
                </StatusBadge>
                {status.warned}
              </div>
            </div>
          </div>
          <dl className="flex flex-col gap-3 border-b pb-4 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-ink-soft">{k}</dt>
                <dd className="text-ink font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-ink text-sm font-semibold">Riwayat tindakan</h3>
            <p className="text-muted-foreground text-xs">7 Nov, listing diturunkan (Admin)</p>
            <p className="text-muted-foreground text-xs">6 Nov, diperingatkan (Admin)</p>
          </div>
          <NoteField label="Alasan (wajib)" placeholder="Misal: harga menyesatkan, 3 pelapor" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              Peringatkan
            </button>
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              Batasi
            </button>
            <button type="button" className={buttonVariants({ variant: "outline" })}>
              Pulihkan
            </button>
            <button type="button" className={buttonVariants({ variant: "destructive" })}>
              <LockKey aria-hidden />
              Tangguhkan akun
            </button>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
