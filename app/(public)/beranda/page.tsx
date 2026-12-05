import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Calendar, CaretRight, Chat, Check, Columns, Info } from "@phosphor-icons/react/dist/ssr";
import { AiHeroBox } from "@/components/ai-ask-box";
import { Featured, SeasonalBanner } from "@/components/home-sections";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { Caller } from "@/lib/server/auth";
import { dayTimeLabel } from "@/lib/format-date";
import { rupiah } from "@/lib/pricing";
import { requirePageCaller } from "@/lib/server/page-auth";
import { listFavorites } from "@/lib/server/services/favorites";
import { myViewings } from "@/lib/server/services/viewings";

// Figma 10 Home (Keisha): logged-in tenant Home; signed-in tenants opening "/" land here.
// FR-HOME-01 (AI hero → /cari), FR-VIEW-02 (next viewing, VW-03), FR-FAV-01 (saved, FAV-01),
// FR-HOME-02/03 (featured LST-02, banner REF-03). Follows the SRD over Figma (decided 19 Nov 2026):
// no saved searches, filter-based recommendations or price/room alerts.
export const metadata: Metadata = { title: "Beranda" };

const panel = "bg-background flex flex-1 flex-col gap-4 rounded-lg border p-6";
const panelTitle = "text-ink text-xl leading-7 font-semibold";
const SAVED_SHOWN = 3;

export default function Page() {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      <main>
        <Suspense fallback={<div className="bg-cream h-[164px]" />}>
          <Tenant />
        </Suspense>
        <Suspense>
          <SeasonalBanner />
        </Suspense>
        <section className="flex flex-col gap-5 px-4 pt-12 pb-[72px] lg:px-20">
          <div className="flex flex-col gap-1">
            <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
              Kos terverifikasi pilihan
            </h2>
            <p className="text-ink-soft text-sm">
              Dekat kampus UGM. Semua pemiliknya sudah lolos cek KTP.
            </p>
          </div>
          <Suspense fallback={<p className="text-ink-soft text-sm">Memuat…</p>}>
            <Featured />
          </Suspense>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Tenant() {
  const caller = await requirePageCaller("/beranda", "tenant");
  const name = caller.profile.display_name?.split(" ")[0];
  return (
    <>
      <section className="bg-cream flex flex-col gap-5 px-4 pt-10 pb-10 lg:px-20">
        <h1 className="page-title">
          {name ? `Halo ${name}, lanjut cari kos?` : "Lanjut cari kos?"}
        </h1>
        <AiHeroBox
          placeholder="Misal: yang dekat FT UGM tapi ada parkir motor"
          className="lg:w-[860px]"
        />
      </section>
      <div className="flex flex-col items-stretch gap-6 px-4 pt-10 lg:flex-row lg:items-start lg:px-20">
        <NextViewing caller={caller} />
        <Saved caller={caller} />
      </div>
    </>
  );
}

async function NextViewing({ caller }: { caller: Caller }) {
  const v = (await myViewings(caller, "upcoming", 1, 1)).data[0];
  return (
    <section className={panel}>
      <div className="flex items-center justify-between">
        <h2 className={panelTitle}>Viewing kamu</h2>
        <Link href="/akun/viewing" className={buttonVariants({ variant: "ghost" })}>
          <CaretRight aria-hidden />
          Lihat semua
        </Link>
      </div>
      {!v ? (
        <p className="text-ink-soft text-sm">
          Belum ada jadwal viewing. Buka kos yang kamu suka, lalu pilih jam lihat kamar.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <span className="bg-placeholder h-[72px] w-[88px] shrink-0 overflow-hidden rounded-md">
              {v.listing.coverPhotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                <img src={v.listing.coverPhotoUrl} alt="" className="size-full object-cover" />
              )}
            </span>
            <div className="flex flex-col gap-1">
              <Link
                href={`/kos/${v.listing.id}`}
                className="text-ink font-semibold hover:underline"
              >
                {v.listing.kosName}
              </Link>
              <p className="text-ink-soft text-sm">{dayTimeLabel(v.start)}</p>
              {v.status === "confirmed" ? (
                <StatusBadge tone="success" icon={Check}>
                  Dikonfirmasi pemilik
                </StatusBadge>
              ) : (
                <StatusBadge tone="pending" icon={Info}>
                  Menunggu konfirmasi pemilik
                </StatusBadge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/akun/viewing" className={buttonVariants({ variant: "outline" })}>
              <Calendar aria-hidden />
              Atur ulang jadwal
            </Link>
            <Link
              href={`/kos/${v.listing.id}/tanya`}
              className={buttonVariants({ variant: "ghost" })}
            >
              <Chat aria-hidden />
              Chat pemilik
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

async function Saved({ caller }: { caller: Caller }) {
  const saved = await listFavorites(caller, 1, SAVED_SHOWN);
  const ids = saved.data.map((s) => s.id);
  return (
    <section className={panel}>
      <div className="flex items-center justify-between">
        <h2 className={panelTitle}>Tersimpan ({saved.total})</h2>
        {ids.length >= 2 ? (
          <Link
            href={`/bandingkan?ids=${ids.join(",")}`}
            className={buttonVariants({ variant: "ghost" })}
          >
            <Columns aria-hidden />
            Bandingkan
          </Link>
        ) : (
          <Link href="/akun/tersimpan" className={buttonVariants({ variant: "ghost" })}>
            <CaretRight aria-hidden />
            Lihat semua
          </Link>
        )}
      </div>
      {!saved.data.length ? (
        <p className="text-ink-soft text-sm">
          Belum ada kos tersimpan. Tekan ikon hati di kartu kos untuk menyimpan.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {saved.data.map((s) => (
            <li key={s.id} className="flex items-center gap-3">
              <span className="bg-placeholder h-11 w-14 shrink-0 overflow-hidden rounded-[8px]">
                {s.coverPhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                  <img src={s.coverPhotoUrl} alt="" className="size-full object-cover" />
                )}
              </span>
              <div className="flex flex-1 flex-col gap-0.5">
                <Link href={`/kos/${s.id}`} className="text-ink text-sm font-semibold">
                  {s.kosName}
                </Link>
                <span className="text-ink-soft text-xs">{rupiah(s.price.monthlyTotal)} /bulan</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
