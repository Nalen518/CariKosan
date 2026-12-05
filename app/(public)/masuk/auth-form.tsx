"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, SignIn, UserPlus } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import { apiPost } from "@/lib/api-client";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

// FR-AUTH-01 email + password (verified) or Google, FR-AUTH-02 Tenant/Owner at sign-up,
// FR-AUTH-06 back to the previous page. Auth calls go straight to Supabase (API_Contract.md §1.2);
// the role screen (mode "peran") is ME-03 for Google sign-ups.

export type AuthMode = "masuk" | "daftar" | "peran";
type Role = "tenant" | "owner";

const input =
  "border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm outline-none focus:border-2";

const roles: { value: Role; title: string; hint: string }[] = [
  { value: "tenant", title: "Cari kos", hint: "Untuk mahasiswa yang cari tempat tinggal" },
  { value: "owner", title: "Pemilik kos", hint: "Untuk pasang dan kelola kamar kos" },
];

/** GET {SUPABASE_URL}/auth/v1/settings (public, anon key) → is the Google provider on? */
async function googleEnabled(): Promise<boolean> {
  const env = publicEnv();
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
    });
    const body = (await res.json()) as { external?: { google?: boolean } };
    return body.external?.google === true;
  } catch {
    return true; // can't tell: let Supabase handle it
  }
}

/** Supabase Auth messages → Bahasa Indonesia. */
function authMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau password salah.";
  if (m.includes("email not confirmed")) {
    return "Email kamu belum diverifikasi. Cek inbox (atau folder spam) buat link verifikasinya.";
  }
  if (m.includes("already registered")) return "Email ini sudah terdaftar. Coba masuk aja.";
  if (m.includes("password should be"))
    return "Password terlalu pendek atau terlalu gampang ditebak.";
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (m.includes("provider is not enabled")) return "Masuk pakai Google belum diaktifkan.";
  return "Ada masalah waktu menghubungi server. Coba lagi sebentar lagi.";
}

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
        name={id}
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

function RolePicker({ role, onChange }: { role: Role; onChange: (r: Role) => void }) {
  return (
    <fieldset className="flex flex-col gap-3 sm:flex-row">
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
            checked={role === r.value}
            onChange={() => onChange(r.value)}
            className="accent-primary mt-0.5 size-5 shrink-0"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-ink text-sm font-semibold">{r.title}</span>
            <span className="text-ink-soft text-xs">{r.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function AuthForm({
  mode,
  next,
  linkError,
}: {
  mode: AuthMode;
  next: string;
  linkError?: boolean;
}) {
  const daftar = mode === "daftar";
  const [role, setRole] = useState<Role>("tenant");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    linkError ? "Link-nya nggak valid atau sudah kedaluwarsa. Coba masuk lagi." : null,
  );
  const [sentTo, setSentTo] = useState<string | null>(null);

  const callback = (withRole: boolean) => {
    const qs = new URLSearchParams({ next, ...(withRole && { role }) });
    return `${window.location.origin}/auth/callback?${qs}`;
  };

  async function google() {
    setBusy(true);
    setError(null);
    // signInWithOAuth navigates away even when the provider is off, which lands on a raw JSON
    // error from Supabase. The public Auth settings say whether Google is enabled.
    if (!(await googleEnabled())) {
      setBusy(false);
      setError("Masuk pakai Google belum tersedia. Pakai email dulu ya.");
      return;
    }
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback(daftar) },
    });
    if (error) {
      setError(authMessage(error.message));
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError(null);
    const auth = createClient().auth;
    if (daftar) {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { data: { role }, emailRedirectTo: callback(false) },
      });
      setBusy(false);
      if (error) return setError(authMessage(error.message));
      // With email verification on there is no session until the link is clicked.
      if (!data.session) return setSentTo(email);
      window.location.assign(next);
      return;
    }
    const { error } = await auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      return setError(authMessage(error.message));
    }
    // Full navigation so every component reads the new session.
    window.location.assign(next);
  }

  async function pickRole() {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/me/role", { role });
      window.location.assign(next);
    } catch {
      setBusy(false);
      setError("Peran belum bisa disimpan. Coba lagi.");
    }
  }

  if (sentTo) {
    return (
      <div className="flex w-full max-w-[400px] flex-col gap-5">
        <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
          Cek email kamu
        </h1>
        <Alert tone="success" title="Link verifikasi sudah dikirim">
          Kami kirim link ke {sentTo}. Buka link itu buat mengaktifkan akun, lalu kamu langsung
          masuk. Nggak ada di inbox? Cek folder spam.
        </Alert>
        <Link href="/masuk" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Kembali ke halaman masuk
        </Link>
      </div>
    );
  }

  if (mode === "peran") {
    return (
      <div className="flex w-full max-w-[400px] flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">
            Satu langkah lagi
          </h1>
          <p className="text-ink-soft text-sm">
            Pilih mau pakai CariKosan buat apa. Ini nggak bisa diganti nanti.
          </p>
        </div>
        <RolePicker role={role} onChange={setRole} />
        {error && (
          <Alert tone="warning" title="Belum berhasil" role="alert">
            {error}
          </Alert>
        )}
        <button
          type="button"
          onClick={pickRole}
          disabled={busy}
          className={buttonVariants({ size: "lg" })}
        >
          <ArrowRight aria-hidden />
          Lanjut
        </button>
      </div>
    );
  }

  const switchHref = `/masuk?${new URLSearchParams({ ...(!daftar && { mode: "daftar" }), next })}`;
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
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
      {daftar && <RolePicker role={role} onChange={setRole} />}
      <button
        type="button"
        onClick={google}
        disabled={busy}
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        Lanjut dengan Google
      </button>
      <div className="flex items-center gap-3">
        <hr className="flex-1" />
        <span className="text-muted-foreground text-xs">atau pakai email</span>
        <hr className="flex-1" />
      </div>
      {/* POST + preventDefault: credentials never end up in the URL */}
      <form method="post" onSubmit={submit} className="flex flex-col gap-5">
        <Field
          id="email"
          label="Email"
          type="email"
          required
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
          required
          autoComplete={daftar ? "new-password" : "current-password"}
        />
        {error && (
          <Alert tone="warning" title="Belum berhasil" role="alert">
            {error}
          </Alert>
        )}
        <button type="submit" disabled={busy} className={buttonVariants({ size: "lg" })}>
          {daftar ? <UserPlus aria-hidden /> : <SignIn aria-hidden />}
          {busy ? "Sebentar…" : daftar ? "Daftar" : "Masuk"}
        </button>
      </form>
      <p className="text-ink-soft flex items-center gap-1 text-sm">
        {daftar ? "Sudah punya akun?" : "Belum punya akun?"}
        <Link href={switchHref} className={buttonVariants({ variant: "ghost" })}>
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
