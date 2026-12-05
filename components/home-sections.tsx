import Link from "next/link";
import { Calendar } from "@phosphor-icons/react/dist/ssr";
import { ListingCard, toCardProps } from "@/components/listing-card";
import { Reveal } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { seasonalBanner } from "@/lib/config/site";
import { sessionDb } from "@/lib/server/auth";
import { featuredListings } from "@/lib/server/services/listings";

// Server sections shared by Home (/) and the logged-in Home (/beranda). Both read at request time,
// so render them inside <Suspense>.

/** REF-03 (D-4: from config). */
export async function SeasonalBanner() {
  await sessionDb(); // request time: the banner depends on today's date
  const banner = seasonalBanner();
  if (!banner.active) return null;
  return (
    <section className="px-4 pt-8 lg:px-20">
      <div className="border-sogan bg-sogan-subtle flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 lg:px-6">
        <Calendar size={20} className="text-sogan" aria-hidden />
        <p className="text-ink flex-1 text-sm font-semibold">{banner.message}</p>
        <Link href="/kos" className={buttonVariants({ variant: "ghost" })}>
          Lihat yang masih kosong
        </Link>
      </div>
    </section>
  );
}

/** LST-02: active listings of verified owners, by rating then newest (D-3), max 8. */
export async function Featured() {
  const cards = await featuredListings(await sessionDb());
  if (!cards.length) {
    return <p className="text-ink-soft text-sm">Belum ada kos terverifikasi. Coba cari dulu.</p>;
  }
  return (
    <Reveal className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((l) => (
        <ListingCard key={l.id} {...toCardProps(l)} />
      ))}
    </Reveal>
  );
}
