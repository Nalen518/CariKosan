import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Calendar, Heart, IdentificationCard } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "@/components/site-header";
import { safeNext } from "@/lib/safe-next";
import { AuthForm, type AuthMode } from "./auth-form";

// Figma 06 Login, adjusted to the SRD (decided 19 Nov 2026): FR-AUTH-01 email + password (verified) or
// Google, FR-AUTH-02 Tenant/Owner choice at sign-up (?mode=daftar), FR-AUTH-06 return to previous page.
// Wired to Supabase Auth (API_Contract.md §1.2/1.3); ?mode=peran is the ME-03 role screen after Google.
export const metadata: Metadata = { title: "Masuk / Daftar" };

const perks = [
  { icon: Heart, text: "Simpan kos incaran dan bandingkan sampai 3" },
  { icon: Calendar, text: "Atur jadwal viewing tanpa chat WA bolak-balik" },
  { icon: IdentificationCard, text: "Pemilik kos bisa verifikasi KTP sekali saja" },
];

export default function Page({ searchParams }: PageProps<"/masuk">) {
  return (
    <div className="bg-background flex min-h-screen flex-col lg:flex-row">
      <section className="paper-grain bg-cream relative flex flex-col gap-6 overflow-hidden px-4 py-6 lg:flex-1 lg:gap-24 lg:py-12 lg:pr-16 lg:pl-20">
        <div className="absolute inset-x-0 bottom-0 hidden h-[420px] lg:block">
          <Image
            src="/images/hero-jogja-street.png"
            alt=""
            fill
            sizes="800px"
            className="object-cover"
          />
          <div className="from-cream to-cream/0 absolute inset-x-0 top-0 h-[140px] bg-linear-to-b" />
        </div>
        <div className="relative">
          <Logo />
        </div>
        <div className="relative flex flex-col gap-6">
          <p className="page-title">
            Satu akun buat cari kos
            <br />
            atau kelola kosmu.
          </p>
          <ul className="hidden flex-col gap-6 lg:flex">
            {perks.map(({ icon: Icon, text }) => (
              <li key={text} className="text-ink-soft flex items-center gap-3">
                <Icon size={22} className="text-primary" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <main className="relative flex w-full flex-1 shrink-0 flex-col items-center justify-center px-4 pt-8 pb-24 lg:w-[640px] lg:flex-none lg:py-0">
        {/* Cache Components: request data (searchParams) must be read inside <Suspense> */}
        <Suspense fallback={null}>
          <Mode searchParams={searchParams} />
        </Suspense>
        <p className="text-muted-foreground absolute bottom-12 text-xs">© 2026 CariKosan</p>
      </main>
    </div>
  );
}

async function Mode({ searchParams }: { searchParams: PageProps<"/masuk">["searchParams"] }) {
  const { mode, next, error } = await searchParams;
  const m: AuthMode = mode === "daftar" ? "daftar" : mode === "peran" ? "peran" : "masuk";
  return (
    <AuthForm
      mode={m}
      next={safeNext(typeof next === "string" ? next : undefined)}
      linkError={error === "link"}
    />
  );
}
