import type { Metadata } from "next";
import {
  Calendar,
  CaretRight,
  Chat,
  Check,
  Clock,
  House,
  Info,
} from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 25 Owner Calendar. FR-VIEW-01 (weekly hours), FR-VIEW-02 (bookings with inquiry ref),
// FR-VIEW-06/07 (confirm, confirm stay). API VW-04, VW-05, VW-07, VW-10, OWN-11/12. Mockup week.
export const metadata: Metadata = { title: "Jadwal Viewing" };

const days = ["Sen 3", "Sel 4", "Rab 5", "Kam 6", "Jum 7", "Sab 8", "Min 9"];
const hours = [
  "08.00",
  "09.00",
  "10.00",
  "11.00",
  "12.00",
  "13.00",
  "14.00",
  "15.00",
  "16.00",
  "17.00",
];
// day index → [first, last] open hour row
const open: Record<number, [number, number]> = { 1: [1, 3], 3: [5, 8], 5: [1, 5] };
const styles = {
  pending: { box: "border-sogan bg-sogan-subtle", label: "Menunggu" },
  confirmed: { box: "border-primary bg-brand-subtle", label: "Dikonfirmasi" },
  done: { box: "border-border-strong bg-muted", label: "Selesai" },
};
const bookings = [
  { day: 1, row: 2, name: "Keisha", status: "pending" },
  { day: 5, row: 3, name: "Dimas", status: "confirmed" },
  { day: 0, row: 5, name: "Fikri", status: "done" },
  { day: 3, row: 7, name: "Nadia R.", status: "confirmed" },
] as const;

const legend = [
  ["bg-success-subtle", "Jam tersedia"],
  ["bg-sogan-subtle", "Menunggu konfirmasi"],
  ["bg-brand-subtle", "Dikonfirmasi"],
  ["bg-muted", "Selesai"],
];

const details = [
  [Calendar, "Selasa, 4 Nov 2026"],
  [Clock, "10.00 sampai 11.00"],
  [House, "Kamar 1, lantai 1"],
  [Chat, "Dari percakapan 4 Nov, 09.12"],
] as const;

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/jadwal">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
            Jadwal viewing
          </h1>
          <p className="text-ink-soft text-sm">3 sampai 9 Nov 2026</p>
        </div>
        <button type="button" className={buttonVariants({ variant: "outline" })}>
          Minggu lalu
        </button>
        <button type="button" className={buttonVariants({ variant: "outline" })}>
          <CaretRight aria-hidden />
          Minggu depan
        </button>
        <button type="button" className={buttonVariants()}>
          <Clock aria-hidden />
          Atur jam tersedia
        </button>
      </div>

      <div className="flex items-start gap-5">
        <div className="bg-background flex-1 overflow-hidden rounded-lg border">
          <table className="w-full table-fixed border-collapse">
            <caption className="sr-only">Jadwal viewing minggu ini</caption>
            <thead>
              <tr className="border-b">
                <td className="w-14" />
                {days.map((d) => (
                  <th
                    key={d}
                    scope="col"
                    className={`py-3 text-sm font-medium ${d === "Sel 4" ? "text-primary font-semibold" : "text-ink-soft"}`}
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((h, row) => (
                <tr key={h} className="h-[58px] border-b last:border-b-0">
                  <th
                    scope="row"
                    className="text-muted-foreground pt-2 pl-2 text-left align-top text-xs font-normal"
                  >
                    {h}
                  </th>
                  {days.map((d, day) => {
                    const isOpen = open[day] && row >= open[day][0] && row <= open[day][1];
                    const b = bookings.find((x) => x.day === day && x.row === row);
                    return (
                      <td
                        key={d}
                        className={`border-l p-0.5 align-top ${isOpen ? "bg-success-subtle/60" : ""}`}
                      >
                        {b && (
                          <div
                            className={`h-[54px] rounded-[8px] border-l-[3px] px-2 py-1.5 text-xs ${styles[b.status].box}`}
                          >
                            <p className="text-ink font-semibold">{b.name}</p>
                            <p className="text-ink-soft">{styles[b.status].label}</p>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="bg-background flex w-[332px] shrink-0 flex-col gap-4 rounded-lg border p-6">
          <StatusBadge tone="pending" icon={Info}>
            Menunggu konfirmasimu
          </StatusBadge>
          <h2 className="text-ink text-xl leading-7 font-semibold">Keisha</h2>
          <ul className="flex flex-col gap-3">
            {details.map(([Icon, text]) => (
              <li key={text} className="text-ink-soft flex items-center gap-3 text-sm">
                <Icon size={18} aria-hidden />
                {text}
              </li>
            ))}
          </ul>
          <button type="button" className={buttonVariants({ size: "lg" })}>
            <Check aria-hidden />
            Konfirmasi viewing
          </button>
          <button type="button" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Tawarkan jam lain
          </button>
          <div className="flex flex-col gap-4 border-t pt-4">
            <p className="text-ink-soft text-sm">Sudah lewat</p>
            <div className="bg-cream flex flex-col items-start gap-2 rounded-[12px] p-3">
              <p className="text-ink text-sm font-semibold">Fikri, Senin 13.00</p>
              <p className="text-ink-soft text-xs">Jadi ngekos di Kamar 6?</p>
              <button type="button" className={buttonVariants({ variant: "outline" })}>
                Konfirmasi tinggal
              </button>
            </div>
            <p className="text-muted-foreground text-xs">
              Konfirmasi tinggal membuka ulasan penghuni.
            </p>
          </div>
        </aside>
      </div>

      <ul className="mt-auto flex gap-4">
        {legend.map(([bg, label]) => (
          <li key={label} className="text-muted-foreground flex items-center gap-2 text-xs">
            <span className={`size-3.5 rounded-[3px] ${bg}`} />
            {label}
          </li>
        ))}
      </ul>
    </ConsoleShell>
  );
}
