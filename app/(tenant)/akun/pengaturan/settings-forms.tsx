"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DownloadSimple, Trash } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiSend } from "@/lib/api-client";
import type { Me, NotificationPrefs } from "@/lib/contracts/me";
import { createClient } from "@/lib/supabase/client";

const card = "bg-background flex flex-col gap-4 rounded-lg border p-6";
const title = "text-ink text-xl leading-7 font-semibold";
const input =
  "border-border-strong text-ink disabled:bg-muted disabled:text-ink-disabled focus:border-ring h-11 rounded-md border px-3 text-sm outline-none";

/** ME-02: display name + private phone. */
export function ProfileForm({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const phone = String(form.get("phone") ?? "").trim();
    setState("saving");
    try {
      await apiSend("PATCH", "/me", {
        displayName: String(form.get("displayName") ?? "").trim(),
        phone: phone || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      setState("saved");
    } catch (err) {
      const field = err instanceof ApiProblem ? err.problem.errors?.[0]?.field : undefined;
      setError(
        field === "phone"
          ? "Nomor HP-nya belum valid. Contoh: 0812 3456 7890."
          : field === "displayName"
            ? "Nama wajib diisi, maksimal 80 karakter."
            : "Belum tersimpan. Coba lagi.",
      );
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className={card} onChange={() => setState("idle")}>
      <h2 className={title}>Profil</h2>
      <div className="flex flex-col gap-2">
        <label htmlFor="displayName" className="text-ink text-sm font-medium">
          Nama
        </label>
        <input
          id="displayName"
          name="displayName"
          required
          maxLength={80}
          defaultValue={me.displayName ?? ""}
          aria-describedby="displayName-help"
          className={input}
        />
        <p id="displayName-help" className="text-muted-foreground text-xs">
          Pemilik cuma lihat nama tampilanmu.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-ink text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          value={me.email ?? ""}
          disabled
          readOnly
          aria-describedby="email-help"
          className={input}
        />
        <p id="email-help" className="text-muted-foreground text-xs">
          Email dipakai buat masuk dan nggak bisa diganti di sini.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="phone" className="text-ink text-sm font-medium">
          Nomor HP
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          maxLength={20}
          defaultValue={me.phone ?? ""}
          placeholder="0812 xxxx xxxx"
          aria-describedby="phone-help"
          className={input}
        />
        <p id="phone-help" className="text-muted-foreground text-xs">
          Nggak pernah dibagikan ke pemilik.
        </p>
      </div>
      {state === "error" && (
        <Alert tone="warning" title="Belum berhasil" role="alert">
          {error}
        </Alert>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={state === "saving"} className={buttonVariants()}>
          {state === "saving" ? "Menyimpan…" : "Simpan perubahan"}
        </button>
        {state === "saved" && (
          <span role="status" className="text-success text-sm">
            Tersimpan
          </span>
        )}
      </div>
    </form>
  );
}

const SWITCHES: { name: keyof NotificationPrefs; title: string; hint: string }[] = [
  {
    name: "emailViewingReminders",
    title: "Pengingat viewing",
    hint: "H-1 dan 2 jam sebelum jadwal",
  },
  { name: "emailReportOutcomes", title: "Hasil laporan", hint: "Saat laporanmu selesai ditinjau" },
  { name: "emailNewInquiries", title: "Pesan baru", hint: "Saat ada balasan chat" },
];

/** FR-NOTIF-02 email switches (ME-02 notificationPrefs), saved on each toggle. */
export function NotificationSwitches({ prefs }: { prefs: NotificationPrefs }) {
  const [values, setValues] = useState(prefs);
  const [error, setError] = useState(false);

  async function toggle(name: keyof NotificationPrefs, on: boolean) {
    const previous = values;
    setValues({ ...values, [name]: on });
    setError(false);
    try {
      await apiSend("PATCH", "/me", { notificationPrefs: { [name]: on } });
    } catch {
      setValues(previous);
      setError(true);
    }
  }

  return (
    <section className={card}>
      <h2 className={title}>Notifikasi email</h2>
      {SWITCHES.map((s) => (
        <label key={s.name} className="flex cursor-pointer items-center gap-4">
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-ink text-sm font-semibold">{s.title}</span>
            <span className="text-muted-foreground text-xs">{s.hint}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            name={s.name}
            checked={values[s.name]}
            onChange={(e) => toggle(s.name, e.target.checked)}
            className="bg-border checked:bg-primary focus-visible:ring-ring relative h-6 w-11 cursor-pointer appearance-none rounded-full transition-colors outline-none before:absolute before:top-[3px] before:left-[3px] before:size-[18px] before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-5 focus-visible:ring-2"
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="text-sogan text-xs">
          Pengaturan belum tersimpan. Coba lagi.
        </p>
      )}
    </section>
  );
}

/** Sign out, ME-04 download, ME-05 delete (type HAPUS to confirm, as the contract requires). */
export function AccountActions({ canDelete }: { canDelete: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await apiSend("DELETE", "/me", { confirm: "HAPUS" });
      await createClient().auth.signOut();
      queryClient.clear();
      router.replace("/");
      router.refresh();
    } catch {
      setError("Akun belum terhapus. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <section className={card}>
      <h2 className={title}>Akun</h2>
      <div className="flex flex-wrap gap-3">
        <SignOutButton className={buttonVariants({ variant: "outline" })} />
        {/* ME-04 is a JSON attachment; a plain link lets the browser download it. */}
        <a href="/api/v1/me/export" download className={buttonVariants({ variant: "outline" })}>
          <DownloadSimple aria-hidden />
          Download data saya
        </a>
        {canDelete && !deleting && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className={buttonVariants({ variant: "destructive" })}
          >
            <Trash aria-hidden />
            Hapus akun
          </button>
        )}
      </div>
      {deleting && (
        <div className="bg-danger-subtle flex flex-col gap-3 rounded-md p-4">
          <label htmlFor="confirm-delete" className="text-ink text-sm">
            Ketik <strong>HAPUS</strong> untuk menghapus akunmu. Ini nggak bisa dibatalkan.
          </label>
          <input
            id="confirm-delete"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
            className={input}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={confirm !== "HAPUS" || busy}
              onClick={remove}
              className={buttonVariants({ variant: "destructive" })}
            >
              {busy ? "Menghapus…" : "Hapus akun permanen"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleting(false);
                setConfirm("");
              }}
              className={buttonVariants({ variant: "ghost" })}
            >
              Batal
            </button>
          </div>
          {error && <p className="text-sogan text-xs">{error}</p>}
        </div>
      )}
      <p className="text-muted-foreground text-xs">
        Hapus akun menghapus data pribadimu. Ulasan dan pesan tetap ada dengan nama &quot;Pengguna
        terhapus&quot;.
      </p>
    </section>
  );
}
