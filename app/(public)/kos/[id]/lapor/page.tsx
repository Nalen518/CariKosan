import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Info } from "@phosphor-icons/react/dist/ssr";
import { Drawer } from "@/components/drawer";
import { buttonVariants } from "@/components/ui/button";
import ListingDetail from "../page";

// Figma 14 Report Listing: drawer over Listing Detail. FR-RPT-01 (reason + text), FR-RPT-02 (straight to
// admin queue), FR-RPT-03 (reporter notified). API RPT-01.
// Follows RPT-01 over Figma (decided 19 Nov 2026): the four contract reasons only, no photo upload,
// details required when reason = other.
// Mockup: nothing is submitted; "Kirim laporan" only closes the drawer.
export const metadata: Metadata = { title: "Laporkan Listing" };

const id = "kos-melati-sagan";
const reasons = [
  {
    value: "fake_photos",
    title: "Foto nggak sesuai kenyataan",
    hint: "Kamar atau bangunan beda dari foto",
  },
  { value: "misleading_price", title: "Harga menyesatkan", hint: "Ada biaya yang nggak ditulis" },
  {
    value: "owner_unresponsive",
    title: "Pemilik nggak bisa dihubungi",
    hint: "Sudah lebih dari 3 hari",
  },
  { value: "other", title: "Lainnya" },
];

export default function Page() {
  return (
    <>
      <ListingDetail />
      <Drawer label="Laporkan listing" closeHref={`/kos/${id}`}>
        <p className="text-ink-soft -mt-3.5 text-sm">
          Laporanmu masuk ke tim kami saat itu juga. Pemilik nggak tahu siapa yang melapor.
        </p>

        <fieldset className="flex flex-col gap-3.5">
          <legend className="text-ink mb-3.5 font-semibold">Ada masalah apa?</legend>
          {reasons.map((r) => (
            <label
              key={r.value}
              className="bg-background has-checked:border-primary has-checked:bg-brand-subtle has-focus-visible:ring-ring flex cursor-pointer items-start gap-3 rounded-[12px] border px-3.5 py-2.5 has-checked:border-[1.5px] has-focus-visible:ring-2"
            >
              <input
                type="radio"
                name="reason"
                value={r.value}
                defaultChecked={r.value === "fake_photos"}
                className="accent-primary mt-0.5 size-5 shrink-0"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-ink text-sm font-semibold">{r.title}</span>
                {r.hint && <span className="text-ink-soft text-xs">{r.hint}</span>}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="details" className="text-ink text-sm font-medium">
            Ceritain singkat
          </label>
          <textarea
            id="details"
            name="details"
            maxLength={1000}
            rows={2}
            aria-describedby="details-help"
            placeholder="Kamar mandinya ternyata di luar, di foto kelihatan di dalam."
            className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-16 resize-none rounded-md border px-3.5 py-3 text-sm outline-none"
          />
          <p id="details-help" className="text-muted-foreground text-xs">
            Wajib diisi kalau pilih &quot;Lainnya&quot;.
          </p>
        </div>

        <div className="flex gap-3 rounded-md border px-4 py-3 text-sm">
          <Info size={20} className="text-icon shrink-0" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="text-ink font-semibold">Kamu bakal dikabari hasilnya</p>
            <p className="text-ink-soft">Kami kirim notifikasi setelah laporan selesai ditinjau.</p>
          </div>
        </div>

        <div className="mt-auto flex gap-3">
          <Link href={`/kos/${id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Batal
          </Link>
          <Link
            href={`/kos/${id}`}
            className={`${buttonVariants({ variant: "destructive", size: "lg" })} flex-1`}
          >
            <Flag aria-hidden />
            Kirim laporan
          </Link>
        </div>
      </Drawer>
    </>
  );
}
