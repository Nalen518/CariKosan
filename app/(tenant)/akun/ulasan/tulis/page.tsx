import type { Metadata } from "next";
import { Alert } from "@/components/alert";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { dateLabel } from "@/lib/format-date";
import { requirePageCaller } from "@/lib/server/page-auth";
import { myReviews } from "@/lib/server/services/reviews";
import { myViewings } from "@/lib/server/services/viewings";
import { ReviewForm } from "./review-form";
import { PageLoader } from "@/components/page-loader";

// Figma 18 Write Review. FR-REV-01 (1–5 stars + text after a completed viewing), FR-REV-02 (hidden until
// the owner confirms the stay), D-7. API REV-02 (text 20–2000 chars).
// Follows the SRD over Figma: no per-category stars, "first name only" toggle or draft (not in REV-02).
export const metadata: Metadata = { title: "Tulis Ulasan" };

const tips = [
  "Ceritain hal yang nggak kelihatan di foto",
  "Sebut kelebihan dan kekurangan",
  "Tulis kondisi sekarang, bukan dulu",
];

async function Body({
  searchParams,
}: {
  searchParams: PageProps<"/akun/ulasan/tulis">["searchParams"];
}) {
  const { viewing: viewingId } = await searchParams;
  const caller = await requirePageCaller(
    `/akun/ulasan/tulis${typeof viewingId === "string" ? `?viewing=${viewingId}` : ""}`,
    "tenant",
  );
  const [past, reviews] = await Promise.all([
    myViewings(caller, "past", 1, 50),
    myReviews(caller, 1, 50),
  ]);
  const viewing = past.data.find((v) => v.id === viewingId && v.status === "completed");
  const already = viewing && reviews.data.some((r) => r.listing.id === viewing.listing.id);

  return (
    <div className="flex flex-col items-stretch gap-8 lg:flex-row lg:items-start">
      <div className="bg-background flex w-full flex-col gap-6 rounded-lg border p-4 sm:p-6 lg:w-[868px]">
        {!viewing ? (
          <Alert tone="warning" title="Viewing-nya nggak ketemu">
            Ulasan cuma bisa ditulis dari viewing yang sudah selesai. Pilih dari halaman Viewing
            saya.
          </Alert>
        ) : already ? (
          <Alert tone="info" title="Kamu sudah nulis ulasan untuk kos ini">
            Satu ulasan per kos. Lihat di halaman Ulasan saya.
          </Alert>
        ) : (
          <>
            <div className="bg-cream flex items-center gap-3.5 rounded-[12px] p-3.5">
              <span className="bg-placeholder h-14 w-[72px] shrink-0 overflow-hidden rounded-[8px]">
                {viewing.listing.coverPhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                  <img
                    src={viewing.listing.coverPhotoUrl}
                    alt=""
                    className="size-full object-cover"
                  />
                )}
              </span>
              <div className="flex flex-col gap-1.5">
                <p className="text-ink font-semibold">{viewing.listing.kosName}</p>
                <StatusBadge tone="success" icon={Check}>
                  Viewing selesai, {dateLabel(viewing.start)}
                </StatusBadge>
              </div>
            </div>
            <ReviewForm listingId={viewing.listing.id} viewingId={viewing.id} />
          </>
        )}
      </div>

      <aside className="flex w-full flex-col gap-4 lg:w-[380px]">
        <section className="bg-background flex flex-col gap-4 rounded-lg border p-6">
          <h2 className="text-ink font-semibold">Ulasan yang membantu</h2>
          <ul className="flex flex-col gap-4">
            {tips.map((t) => (
              <li key={t} className="text-ink-soft flex items-center gap-2.5 text-sm">
                <Check size={18} className="text-success-icon" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </section>
        <Alert tone="info" title="Kenapa ada badge penghuni?">
          Ulasanmu baru tampil setelah pemilik konfirmasi kamu benar tinggal di sini. Jadi nggak ada
          ulasan titipan.
        </Alert>
      </aside>
    </div>
  );
}

export default function Page(props: PageProps<"/akun/ulasan/tulis">) {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader />
      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-6 pb-[72px] lg:px-20">
        <Link href="/akun/viewing" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
          Kembali ke viewing saya
        </Link>
        <h1 className="page-title">Tulis ulasan</h1>
        <Suspense fallback={<PageLoader label="Memuat…" />}>
          <Body searchParams={props.searchParams} />
        </Suspense>
      </main>
      <SiteFooter roofline />
    </div>
  );
}
