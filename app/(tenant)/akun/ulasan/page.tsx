import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, Check, Info, Star, Warning } from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 19 My Reviews. FR-REV-04 (all my reviews incl. pending_stay). API REV-03.
// Follows the SRD over Figma: no Edit/Hapus or owner-reminder promise (no such endpoint or job).
export const metadata: Metadata = { title: "Ulasan Saya" };

const reviews = [
  {
    name: "Wisma Asri Karangwuni",
    meta: "Ditulis 7 Nov 2026. Ngekos sejak Nov 2026.",
    rating: 4,
    text: "Kamarnya bersih dan sesuai foto. Bu Wati cepat kalau ada yang rusak. Parkiran agak sempit kalau malam, tapi aman karena ada gerbang.",
    published: true,
  },
  {
    name: "Kos Mawar Jakal (kos lamamu)",
    meta: "Ditulis 20 Okt 2026. Ngekos Agu 2025 s.d. Okt 2026.",
    rating: 3,
    text: "Lokasinya enak dekat warung, tapi WiFi sering putus di jam malam.",
    published: false,
  },
];

export default function Page() {
  return (
    <AccountShell active="/akun/ulasan">
      <h2 className="text-ink text-xl leading-7 font-semibold">{reviews.length} ulasan</h2>
      <ul className="flex flex-col gap-6">
        {reviews.map((r) => (
          <li key={r.name} className="bg-background flex flex-col gap-3.5 rounded-lg border p-6">
            <div className="flex items-center gap-3.5">
              <span className="bg-placeholder h-[52px] w-16 rounded-[8px]" />
              <div className="flex flex-1 flex-col gap-1">
                <p className="text-ink font-semibold">{r.name}</p>
                <p className="text-muted-foreground text-xs">{r.meta}</p>
              </div>
              {r.published ? (
                <StatusBadge tone="success" icon={Check}>
                  Tampil di listing
                </StatusBadge>
              ) : (
                <StatusBadge tone="pending" icon={Info}>
                  Disembunyikan dulu
                </StatusBadge>
              )}
            </div>
            <p className="flex gap-0.5" role="img" aria-label={`Rating ${r.rating} dari 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={18}
                  weight="fill"
                  className={n <= r.rating ? "text-rating" : "text-border-strong"}
                  aria-hidden
                />
              ))}
            </p>
            <p className="text-ink-soft text-sm">{r.text}</p>
            {r.published ? (
              <Link
                href="/kos/wisma-asri-karangwuni#ulasan"
                className={`${buttonVariants({ variant: "ghost" })} self-start`}
              >
                <CaretRight aria-hidden />
                Lihat di listing
              </Link>
            ) : (
              <div className="bg-sogan-subtle flex gap-3 rounded-md px-4 py-3 text-sm">
                <Warning size={20} className="text-sogan shrink-0" aria-hidden />
                <div className="flex flex-col gap-0.5">
                  <p className="text-ink font-semibold">Menunggu konfirmasi pemilik</p>
                  <p className="text-ink-soft">
                    Ulasan tampil setelah pemilik konfirmasi kamu pernah tinggal di sini.
                  </p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </AccountShell>
  );
}
