import type { Metadata } from "next";
import { Alert } from "@/components/alert";
import Link from "next/link";
import { Suspense } from "react";
import { CaretRight, Check, Info, Star, X } from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { MyReview } from "@/lib/contracts/reviews";
import { dateLabel } from "@/lib/format-date";
import { stayLabel } from "@/lib/listing-labels";
import { requirePageCaller } from "@/lib/server/page-auth";
import { myReviews } from "@/lib/server/services/reviews";
import { PageLoader } from "@/components/page-loader";

// Figma 19 My Reviews. FR-REV-04 (all my reviews incl. pending_stay). API REV-03.
// Follows the SRD over Figma: no Edit/Hapus or owner-reminder promise (no such endpoint or job).
export const metadata: Metadata = { title: "Ulasan Saya" };

function StatusFor({ r }: { r: MyReview }) {
  if (r.status === "published")
    return (
      <StatusBadge tone="success" icon={Check}>
        Tampil di listing
      </StatusBadge>
    );
  if (r.status === "removed")
    return (
      <StatusBadge tone="danger" icon={X}>
        Dihapus
      </StatusBadge>
    );
  return (
    <StatusBadge tone="pending" icon={Info}>
      Disembunyikan dulu
    </StatusBadge>
  );
}

async function Reviews() {
  const caller = await requirePageCaller("/akun/ulasan", "tenant");
  const { data: reviews } = await myReviews(caller, 1, 50);
  if (!reviews.length) {
    return (
      <div className="bg-background flex flex-col items-center gap-3 rounded-lg border px-6 py-16 text-center">
        <p className="text-ink font-semibold">Belum ada ulasan</p>
        <p className="text-ink-soft text-sm">
          Kamu bisa nulis ulasan setelah viewing selesai, dari halaman Viewing saya.
        </p>
        <Link href="/akun/viewing" className={buttonVariants({ variant: "outline" })}>
          Ke viewing saya
        </Link>
      </div>
    );
  }
  return (
    <>
      <h2 className="text-ink text-xl leading-7 font-semibold">{reviews.length} ulasan</h2>
      <ul className="flex flex-col gap-6">
        {reviews.map((r) => (
          <li
            key={r.id}
            className="bg-background flex flex-col gap-3.5 rounded-lg border p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-center gap-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-ink font-semibold">{r.listing.title}</p>
                <p className="text-muted-foreground text-xs">
                  Ditulis {dateLabel(r.createdAt)}.
                  {r.verifiedStay && ` ${stayLabel(r.verifiedStay)}.`}
                </p>
              </div>
              <StatusFor r={r} />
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
            {r.status === "published" && (
              <Link
                href={`/kos/${r.listing.id}#ulasan`}
                className={`${buttonVariants({ variant: "ghost" })} self-start`}
              >
                <CaretRight aria-hidden />
                Lihat di listing
              </Link>
            )}
            {r.status === "pending_stay" && (
              <Alert tone="warning" title="Menunggu konfirmasi pemilik">
                Ulasan tampil setelah pemilik konfirmasi kamu pernah tinggal di sini.
              </Alert>
            )}
            {r.status === "removed" && (
              <Alert tone="info" title="Ulasan ini nggak ditampilkan">
                Ulasan ini nggak lagi tampil di halaman kos.
              </Alert>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  return (
    <AccountShell active="/akun/ulasan">
      <Suspense fallback={<PageLoader label="Memuat ulasan…" />}>
        <Reviews />
      </Suspense>
    </AccountShell>
  );
}
