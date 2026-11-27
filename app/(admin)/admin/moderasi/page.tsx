import type { Metadata } from "next";
import { Check, ShieldCheck, X } from "@phosphor-icons/react/dist/ssr";
import { NoteField, PageTitle, panel, row } from "@/components/admin-parts";
import { ConsoleShell } from "@/components/console-shell";
import { feeLabel, monthlyTotal, rupiah, type Fee } from "@/lib/pricing";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 28 Admin Moderation. FR-MOD-02 (approve/reject, note required to reject), FR-MOD-05 (oldest
// first, count). API ADM-01, ADM-02. Follows the contract over Figma: no automatic checks, similar-photo
// detection, change-type filters or before/after price diff.
export const metadata: Metadata = { title: "Moderasi Listing" };

// oldest first (ADM-01)
const queue = [
  { name: "Kos Pak Darmo", by: "Pak Darmo, kemarin" },
  { name: "Wisma Kinanti", by: "Bu Endang, kemarin" },
  { name: "Kos Mawar Jakal, Kamar 2", by: "Bu Lastri, 5 jam lalu" },
  { name: "Kos Seruni Pogung", by: "Pak Hendro, 3 jam lalu" },
  { name: "Kos Melati Sagan, Kamar 5", by: "Ibu Sri, 2 jam lalu" },
];
const rent = 1000000;
const fees: [string, Fee][] = [
  ["Listrik", { mode: "estimate", amount: 150000 }],
  ["Air", { mode: "fixed", amount: 50000 }],
  ["WiFi", { mode: "fixed", amount: 50000 }],
  ["Kebersihan", { mode: "included", amount: 0 }],
];

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/moderasi">
      <PageTitle title="Moderasi listing" sub="7 listing menunggu, yang paling lama di atas." />
      <div className="flex items-start gap-5">
        <ul className="bg-background flex-1 overflow-hidden rounded-lg border">
          {queue.map((q, i) => (
            <li key={q.name}>
              <button type="button" aria-current={i === 0 ? "true" : undefined} className={row}>
                <span className="bg-placeholder h-11 w-14 shrink-0 rounded-[8px]" />
                <span className="flex flex-col gap-0.5">
                  <span className="text-ink text-sm font-semibold">{q.name}</span>
                  <span className="text-muted-foreground text-xs">{q.by}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className={`${panel} w-[440px]`}>
          <h2 className="text-ink text-xl leading-7 font-semibold">Kos Pak Darmo</h2>
          <p className="text-ink-soft flex items-center gap-2 text-sm">
            Pak Darmo
            <StatusBadge tone="success" icon={ShieldCheck}>
              Terverifikasi
            </StatusBadge>
          </p>
          <div className="grid grid-cols-3 gap-2" aria-label="Foto listing">
            <span className="bg-placeholder h-20 rounded-md" />
            <span className="bg-placeholder h-20 rounded-md" />
            <span className="bg-placeholder h-20 rounded-md" />
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            {[
              ["Sewa kamar", rupiah(rent)] as const,
              ...fees.map(([l, f]) => [l, feeLabel(f)] as const),
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t pt-2 font-semibold">
              <dt className="text-ink">Total all-in</dt>
              <dd className="text-primary">
                {rupiah(
                  monthlyTotal(
                    rent,
                    fees.map(([, f]) => f),
                  ),
                )}
              </dd>
            </div>
          </dl>
          <p className="text-ink-soft text-sm">
            Putra, Pogung. WiFi, parkir motor, laundry. Jam malam 23.00, boleh masak.
          </p>
          <NoteField
            label="Alasan (wajib kalau ditolak)"
            placeholder="Misal: foto kamar kurang jelas"
          />
          <div className="flex gap-2.5">
            <button type="button" className={buttonVariants({ variant: "destructive" })}>
              <X aria-hidden />
              Tolak
            </button>
            <button type="button" className={`${buttonVariants()} flex-1`}>
              <Check aria-hidden />
              Setujui
            </button>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
