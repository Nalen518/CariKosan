import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, Check } from "@phosphor-icons/react/dist/ssr";
import { buttonVariants } from "@/components/ui/button";
import ListingDetail from "../../page";

// Figma 15 Request Sent: dialog over Listing Detail after VW-02. FR-VIEW-02 (shows in My Viewings),
// FR-VIEW-04 (24 h confirm window), FR-LST address rule ("alamat lengkap" after confirmation).
export const metadata: Metadata = { title: "Permintaan Viewing Terkirim" };

const id = "kos-melati-sagan";
const next = [
  "Tunggu konfirmasi pemilik",
  "Alamat lengkap muncul setelah dikonfirmasi",
  "Datang sesuai jadwal, bisa atur ulang kalau berhalangan",
];

export default function Page(props: PageProps<"/kos/[id]/viewing/terkirim">) {
  return (
    <>
      <ListingDetail params={props.params} searchParams={props.searchParams} />
      <div className="fixed inset-0 z-50 grid place-items-center">
        <Link
          href={`/kos/${id}`}
          tabIndex={-1}
          aria-hidden
          className="bg-ink/45 absolute inset-0"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sent-title"
          className="bg-background animate-in fade-in zoom-in-95 relative flex w-[520px] flex-col gap-5 rounded-[20px] px-8 pt-8 pb-7 shadow-[0_16px_40px_-8px_rgb(15_23_42/0.14)] duration-300 motion-reduce:animate-none"
        >
          <span className="bg-success-subtle grid size-14 place-items-center rounded-full">
            <Check size={28} className="text-success-icon" aria-hidden />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2
              id="sent-title"
              className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]"
            >
              Permintaan viewing terkirim
            </h2>
            <p className="text-ink-soft text-sm">
              Ibu Sri bakal konfirmasi maksimal 24 jam. Kamu dapat notifikasi begitu dikonfirmasi.
            </p>
          </div>
          <div className="bg-cream flex items-center gap-3.5 rounded-[12px] p-3.5">
            <span className="bg-placeholder h-14 w-16 rounded-[8px]" />
            <div className="flex flex-col gap-1">
              <p className="text-ink text-sm font-semibold">Kos Melati Sagan</p>
              <p className="text-ink-soft flex items-center gap-1.5 text-sm">
                <Calendar size={16} aria-hidden />
                Selasa, 4 Nov 2026, 10.00
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            <h3 className="text-ink text-sm font-semibold">Selanjutnya</h3>
            <ol className="flex flex-col gap-2.5">
              {next.map((step, i) => (
                <li key={step} className="text-ink-soft flex items-center gap-2.5 text-sm">
                  <span className="bg-muted grid size-6 place-items-center rounded-full text-xs font-medium">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="flex gap-3">
            <Link
              href={`/kos/${id}`}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Kembali ke kos
            </Link>
            <Link href="/akun/viewing" className={`${buttonVariants({ size: "lg" })} flex-1`}>
              <Calendar aria-hidden />
              Lihat viewing saya
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
