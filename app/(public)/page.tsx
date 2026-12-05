import type { Metadata } from "next";
import { HeroMotion, Reveal } from "@/components/motion";
import Image from "next/image";
import Link from "next/link";
import {
  CaretRight,
  Chat,
  Check,
  IdentificationCard,
  List,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from "@phosphor-icons/react/dist/ssr";
import { AiHeroBox } from "@/components/ai-ask-box";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Featured, SeasonalBanner } from "@/components/home-sections";
import { sessionCaller } from "@/lib/server/page-auth";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 01 Home. FR-HOME-01 (AI hero → /cari, AI-01), FR-HOME-02 (featured, LST-02), FR-HOME-03
// (seasonal banner, REF-03: shown 1 July – 31 August only). A signed-in tenant gets the logged-in Home
// (Figma 10, /beranda); owners and admins keep this page and reach their console from the header.
export const metadata: Metadata = { title: "Beranda" };

const suggestions = ["Kos putri dekat UGM", "Di bawah 1 juta", "Boleh bawa motor"];

// Typed into the search box one by one; the first one is the box's own placeholder.
const PREFIX = "Misal: ";
const examples = [
  "kos putri dekat FT UGM, maks 1,5 juta, bisa masak",
  "kos campur dekat FEB UGM, ada parkir motor",
  "kamar mandi dalam dan WiFi, dekat FKKMK UGM",
  "kos tenang buat S2, tamu boleh menginap",
];

// Headline words rise into place one by one (components/motion.tsx); the text stays readable.
const words = (text: string) =>
  text.split(" ").map((w, i) => (
    <span key={i}>
      {i > 0 && " "}
      <span data-hero="word" className="inline-block">
        {w}
      </span>
    </span>
  ));

const birds = [
  { top: 70, scale: 1 },
  { top: 110, scale: 0.7 },
  { top: 52, scale: 0.55 },
];

const trust = [
  { icon: ShieldCheck, label: "Pemilik dicek KTP-nya" },
  { icon: Star, label: "Ulasan dari penghuni asli" },
  { icon: Check, label: "Harga udah all-in" },
];

const reasons = [
  {
    icon: IdentificationCard,
    title: "Pemilik dicek KTP-nya",
    body: "Setiap pemilik upload KTP, dicek tim kami. Data KTP dihapus setelah selesai.",
  },
  {
    icon: Chat,
    title: "Ulasan dari penghuni asli",
    body: "Cuma yang pernah ngekos di sana yang bisa kasih ulasan. Nggak ada ulasan titipan.",
  },
  {
    icon: List,
    title: "Harga udah all-in",
    body: "Sewa, listrik, air, WiFi, sampai kebersihan ditulis jelas. Nggak ada kaget di akhir bulan.",
  },
];

export default function Page() {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader />
      <main>
        <HeroMotion
          examples={examples}
          prefix={PREFIX}
          className="bg-cream relative flex flex-col overflow-hidden lg:block lg:h-[720px]"
        >
          <Image
            src="/images/hero-jogja-street.png"
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
            data-hero="image"
          />
          <div className="from-cream/92 via-cream/75 to-cream/0 max-lg:via-cream/88 max-lg:to-cream/80 absolute inset-0 bg-linear-to-r via-42% to-62%" />
          {birds.map((b, i) => (
            <svg
              key={i}
              data-hero="bird"
              aria-hidden
              viewBox="0 0 24 10"
              className="text-ink/40 absolute -left-16 w-6"
              style={{ top: b.top, scale: b.scale }}
            >
              <path
                d="M1 6 Q6.5 0 12 6 Q17.5 0 23 6"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            </svg>
          ))}
          <div
            data-hero="copy"
            className="relative flex flex-col items-start gap-5 px-4 pt-10 pb-6 lg:absolute lg:top-[102px] lg:left-[120px] lg:w-[600px] lg:p-0"
          >
            <h1 className="text-ink font-serif text-[44px] leading-[48px] tracking-[-1px] lg:text-[68px] lg:leading-[72px]">
              {words("Cari kos di Jogja,")}
              <br />
              <span className="relative inline-block">
                {words("tanpa drama.")}
                <svg
                  aria-hidden
                  viewBox="0 0 300 14"
                  preserveAspectRatio="none"
                  className="text-primary absolute -bottom-1 left-0 h-3.5 w-full"
                >
                  <path
                    data-hero="underline"
                    d="M3 10 C 70 3, 170 2, 297 7"
                    pathLength={1}
                    strokeDasharray={1}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={4}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </span>
            </h1>
            <p className="text-ink-soft">
              Ceritain maunya kamu pakai bahasa sehari-hari. AI kami carikan dari listing CariKosan,
              lengkap dengan harga all-in. Pemilik yang sudah dicek KTP-nya diberi tanda.
            </p>
            <AiHeroBox placeholder={PREFIX + examples[0]} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground text-sm">Coba:</span>
              {suggestions.map((s) => (
                <Link
                  key={s}
                  href={`/cari?q=${encodeURIComponent(s)}`}
                  className="border-border-strong bg-background text-ink hover:bg-muted flex h-9 items-center rounded-full border px-4 text-sm font-medium"
                >
                  {s}
                </Link>
              ))}
            </div>
            <Link href="/kos" className={buttonVariants({ variant: "ghost" })}>
              <SlidersHorizontal aria-hidden />
              Lebih suka pakai filter
            </Link>
          </div>
          <ul
            data-hero="strip"
            className="bg-background/96 relative mx-4 mb-8 flex flex-col gap-3 rounded-lg border px-6 py-4 shadow-md lg:absolute lg:bottom-8 lg:left-[120px] lg:m-0 lg:flex-row lg:gap-8"
          >
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="text-ink flex items-center gap-2 text-sm font-medium">
                <Icon size={20} weight={Icon === Star ? "fill" : "regular"} aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </HeroMotion>

        <Suspense>
          <TenantHome />
          <SeasonalBanner />
        </Suspense>

        <section className="flex flex-col gap-6 px-4 pt-12 pb-[72px] lg:px-20">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-col gap-1">
              <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
                Kos terverifikasi pilihan
              </h2>
              <p className="text-ink-soft text-sm">
                Dekat kampus UGM. Semua pemiliknya sudah lolos cek KTP.
              </p>
            </div>
            <Link href="/kos?verifiedOnly=true" className={buttonVariants({ variant: "ghost" })}>
              <CaretRight aria-hidden />
              Lihat semua
            </Link>
          </div>
          <Suspense fallback={<p className="text-ink-soft text-sm">Memuat…</p>}>
            <Featured />
          </Suspense>
        </section>

        <section className="bg-cream flex flex-col gap-8 px-4 pt-16 pb-[72px] lg:px-20">
          <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
            Kenapa cari kos di sini
          </h2>
          <Reveal className="flex flex-col gap-8 lg:flex-row">
            {reasons.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-1 flex-col gap-3">
                <span className="bg-background grid size-12 place-items-center rounded-[12px] border">
                  <Icon size={24} className="text-primary" aria-hidden />
                </span>
                <h3 className="text-ink text-xl leading-7 font-semibold">{title}</h3>
                <p className="text-ink-soft text-sm">{body}</p>
              </div>
            ))}
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Signed-in tenants land on their own Home (Figma 10). */
async function TenantHome() {
  const caller = await sessionCaller();
  if (caller?.profile.role === "tenant" && caller.profile.role_chosen) redirect("/beranda");
  return null;
}
