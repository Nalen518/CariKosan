import type { Metadata } from "next";
import Link from "next/link";
import { Info, PaperPlaneRight } from "@phosphor-icons/react/dist/ssr";
import { Drawer } from "@/components/drawer";
import { buttonVariants } from "@/components/ui/button";
import ListingDetail from "../page";

// Figma 04 Book Viewing: drawer over Listing Detail. FR-VIEW-01 (free slots), FR-VIEW-02 (book),
// FR-VIEW-04 (24 h note). API VW-01 (slots), VW-02 (book).
// Mockup: Figma days/slots; "Kirim permintaan" only navigates to the Request Sent screen.
export const metadata: Metadata = { title: "Ajukan Viewing" };

const id = "kos-melati-sagan";
const days = [
  ["Sen", "3 Nov"],
  ["Sel", "4 Nov"],
  ["Rab", "5 Nov"],
  ["Kam", "6 Nov"],
  ["Jum", "7 Nov"],
];
// taken = already requested/confirmed by someone else (BR-05)
const slots = [
  { time: "09.00" },
  { time: "10.00" },
  { time: "11.00", taken: true },
  { time: "13.00" },
  { time: "15.00" },
  { time: "16.00", taken: true },
];

const option =
  "border-border-strong bg-background text-ink has-checked:border-primary has-checked:bg-primary has-focus-visible:ring-ring flex cursor-pointer items-center justify-center rounded-md border has-checked:text-white has-focus-visible:ring-2";

export default function Page() {
  return (
    <>
      <ListingDetail />
      <Drawer label="Ajukan viewing" closeHref={`/kos/${id}`}>
        <div className="bg-cream flex items-center gap-3 rounded-[12px] p-3">
          <span className="bg-placeholder size-14 rounded-[8px]" />
          <div className="flex flex-col gap-0.5">
            <p className="text-ink text-sm font-semibold">Kos Melati Sagan</p>
            <p className="text-ink-soft text-xs">Rp1.450.000 /bulan, semua sudah termasuk</p>
          </div>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-ink mb-3 font-semibold">Pilih tanggal</legend>
          <div className="flex gap-2">
            {days.map(([day, date]) => (
              <label key={date} className={`${option} group w-[76px] flex-col gap-0.5 py-2.5`}>
                <input
                  type="radio"
                  name="date"
                  value={date}
                  defaultChecked={date === "4 Nov"}
                  className="sr-only"
                />
                <span className="text-ink-soft text-xs group-has-checked:text-white">{day}</span>
                <span className="text-sm font-semibold">{date}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          {/* shortcut: heading follows the Figma-selected day; make it reactive when VW-01 is wired */}
          <legend className="text-ink mb-3 font-semibold">Pilih jam (Selasa, 4 Nov)</legend>
          <div className="flex flex-wrap gap-2">
            {slots.map(({ time, taken }) => (
              <label
                key={time}
                className={`${option} has-disabled:bg-muted has-disabled:text-ink-disabled h-10 w-[130px] text-sm font-medium has-checked:font-semibold has-disabled:cursor-not-allowed has-disabled:border-transparent`}
              >
                <input
                  type="radio"
                  name="time"
                  value={time}
                  disabled={taken}
                  defaultChecked={time === "10.00"}
                  className="sr-only"
                />
                {time}
                {taken && <span className="sr-only"> (sudah diambil)</span>}
              </label>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">Jam abu-abu sudah diambil orang lain.</p>
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="note" className="text-ink text-sm font-medium">
            Catatan untuk pemilik (opsional)
          </label>
          <input
            id="note"
            name="note"
            maxLength={500}
            aria-describedby="note-help"
            placeholder="Mau lihat kamar yang di lantai 2"
            className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none"
          />
          <p id="note-help" className="text-muted-foreground text-xs">
            Jangan tulis nomor HP di sini.
          </p>
        </div>

        <div className="flex gap-3 rounded-md border px-4 py-3 text-sm">
          <Info size={20} className="text-icon shrink-0" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="text-ink font-semibold">Pemilik konfirmasi maksimal 24 jam</p>
            <p className="text-ink-soft">
              Kalau belum dikonfirmasi, kami kasih tahu dan tawarkan jam lain.
            </p>
          </div>
        </div>

        <div className="mt-auto flex gap-3">
          <Link href={`/kos/${id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Batal
          </Link>
          <Link
            href={`/kos/${id}/viewing/terkirim`}
            className={`${buttonVariants({ size: "lg" })} flex-1`}
          >
            <PaperPlaneRight aria-hidden />
            Kirim permintaan
          </Link>
        </div>
      </Drawer>
    </>
  );
}
