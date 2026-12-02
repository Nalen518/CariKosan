import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountShell } from "@/components/account-shell";
import { toCardProps } from "@/components/listing-card";
import { buttonVariants } from "@/components/ui/button";
import { requirePageCaller } from "@/lib/server/page-auth";
import { listFavorites } from "@/lib/server/services/favorites";
import { SavedGrid } from "./saved-grid";
import { PageLoader } from "@/components/page-loader";

// Figma 16 Saved Listings. FR-FAV-01 (saved, unsave), FR-FAV-02 (pick 2–3 to compare). API FAV-01/03, FAV-04.
// Per SRD (decided 19 Nov 2026) no "Harga turun" / "Sisa 1 kamar" badges under the cards.
export const metadata: Metadata = { title: "Kos Tersimpan" };

async function Saved() {
  const caller = await requirePageCaller("/akun/tersimpan", "tenant");
  const { data } = await listFavorites(caller, 1, 50);
  if (!data.length) {
    return (
      <div className="bg-background flex flex-col items-center gap-3 rounded-lg border px-6 py-16 text-center">
        <p className="text-ink font-semibold">Belum ada kos tersimpan</p>
        <p className="text-ink-soft text-sm">
          Tekan ikon hati di kartu kos buat nyimpen, nanti bisa dibandingkan di sini.
        </p>
        <Link href="/kos" className={buttonVariants({ variant: "outline" })}>
          Cari kos
        </Link>
      </div>
    );
  }
  return <SavedGrid cards={data.map((l) => toCardProps(l))} />;
}

export default function Page() {
  return (
    <AccountShell active="/akun/tersimpan">
      {/* Cache Components: the session cookie is read inside <Suspense> */}
      <Suspense fallback={<PageLoader label="Memuat kos tersimpan…" />}>
        <Saved />
      </Suspense>
    </AccountShell>
  );
}
