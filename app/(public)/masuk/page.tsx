import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  Calendar,
  Heart,
  IdentificationCard,
  SignIn,
  UserPlus,
} from "@phosphor-icons/react/dist/ssr";
import { Logo } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 06 Login, adjusted to the SRD (decided 19 Nov 2026): FR-AUTH-01 email + password (verified) or
// Google, FR-AUTH-02 Tenant/Owner choice at sign-up (?mode=daftar), FR-AUTH-06 return to previous page.
// Mockup only: no <form>, so nothing submits and no email/password can land in a URL; Supabase Auth later.
export const metadata: Metadata = { title: "Masuk / Daftar" };

const perks = [
  { icon: Heart, text: "Simpan kos incaran dan bandingkan sampai 3" },
  { icon: Calendar, text: "Atur jadwal viewing tanpa chat WA bolak-balik" },
  { icon: IdentificationCard, text: "Pemilik kos bisa verifikasi KTP sekali saja" },
];

export default function Page({ searchParams }: PageProps<"/masuk">) {
  return (
    <div className="bg-background flex min-h-screen">
      <section className="paper-grain bg-cream relative flex flex-1 flex-col gap-24 overflow-hidden py-12 pr-16 pl-20">
        <div className="absolute inset-x-0 bottom-0 h-[420px]">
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
          <p className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
            Satu akun buat cari kos
            <br />
            atau kelola kosmu.
          </p>
          <ul className="flex flex-col gap-6">
            {perks.map(({ icon: Icon, text }) => (
              <li key={text} className="text-ink-soft flex items-center gap-3">
                <Icon size={22} className="text-primary" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <main className="relative flex w-[640px] shrink-0 flex-col items-center justify-center">
        {/* Cache Components: request data (searchParams) must be read inside <Suspense> */}
        <Suspense fallback={<AuthForm mode="masuk" />}>
          <Mode searchParams={searchParams} />
        </Suspense>
        <p className="text-muted-foreground absolute bottom-12 text-xs">© 2026 CariKosan</p>
      </main>
    </div>
  );
}

const input =
  "border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none focus:border-2";

function Field({
  id,
  label,
  help,
  ...props
}: { id: string; label: string; help?: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-ink text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className={input}
        {...props}
      />
      {help && (
        <p id={`${id}-help`} className="text-muted-foreground text-xs">
          {help}
        </p>
      )}
    </div>
  );
}

const roles = [
  { value: "tenant", title: "Cari kos", hint: "Untuk mahasiswa yang cari tempat tinggal" },
  { value: "owner", title: "Pemilik kos", hint: "Untuk pasang dan kelola kamar kos" },
];

function AuthForm({ mode }: { mode: "masuk" | "daftar" }) {
  const daftar = mode === "daftar";
  return (
    <div className="flex w-[400px] flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
          {daftar ? "Bikin akun dulu ya" : "Masuk dulu ya"}
        </h1>
        <p className="text-ink-soft text-sm">
          {daftar
            ? "Pilih mau pakai CariKosan buat apa. Ini nggak bisa diganti nanti."
            : "Setelah masuk, kamu langsung balik ke kos yang tadi kamu lihat."}
        </p>
      </div>
      {daftar && (
        // FR-AUTH-02: role is picked once at sign-up (ME-03 covers Google sign-ups later)
        <fieldset className="flex gap-3">
          <legend className="sr-only">Daftar sebagai</legend>
          {roles.map((r) => (
            <label
              key={r.value}
              className="bg-background has-checked:border-primary has-checked:bg-brand-subtle has-focus-visible:ring-ring flex flex-1 cursor-pointer items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 has-checked:border-[1.5px] has-focus-visible:ring-2"
            >
              <input
                type="radio"
                name="role"
                value={r.value}
                defaultChecked={r.value === "tenant"}
                className="accent-primary mt-0.5 size-5 shrink-0"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-ink text-sm font-semibold">{r.title}</span>
                <span className="text-ink-soft text-xs">{r.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <button type="button" className={buttonVariants({ variant: "outline", size: "lg" })}>
        Lanjut dengan Google
      </button>
      <div className="flex items-center gap-3">
        <hr className="flex-1" />
        <span className="text-muted-foreground text-xs">atau pakai email</span>
        <hr className="flex-1" />
      </div>
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="keisha@mail.ugm.ac.id"
        help={
          daftar
            ? "Kami kirim link verifikasi ke email ini. Kamu bisa masuk setelah email terverifikasi."
            : undefined
        }
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete={daftar ? "new-password" : "current-password"}
      />
      <button type="button" className={buttonVariants({ size: "lg" })}>
        {daftar ? <UserPlus aria-hidden /> : <SignIn aria-hidden />}
        {daftar ? "Daftar" : "Masuk"}
      </button>
      <p className="text-ink-soft flex items-center gap-1 text-sm">
        {daftar ? "Sudah punya akun?" : "Belum punya akun?"}
        <Link
          href={daftar ? "/masuk" : "/masuk?mode=daftar"}
          className={buttonVariants({ variant: "ghost" })}
        >
          {daftar ? "Masuk" : "Daftar"}
        </Link>
      </p>
      <p className="text-muted-foreground text-xs">
        Dengan {daftar ? "mendaftar" : "masuk"}, kamu setuju dengan Syarat dan Kebijakan Privasi
        CariKosan.
      </p>
    </div>
  );
}

async function Mode({ searchParams }: { searchParams: PageProps<"/masuk">["searchParams"] }) {
  const { mode } = await searchParams;
  return <AuthForm mode={mode === "daftar" ? "daftar" : "masuk"} />;
}
