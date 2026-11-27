import type { Metadata } from "next";
import { DownloadSimple, Info, SignOut, Trash } from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 20 Settings. FR-AUTH-04 (ME-01/02), FR-AUTH-07 download data (ME-04), FR-AUTH-08 delete (ME-05),
// FR-NOTIF-02 email switches, FR-RPT-04 my reports (RPT-02), D-9.
// Follows the SRD over Figma: only the three ME-02 switches, no saved-filter/navbar personalisation, and
// no "AI chats are never saved" claim (FR-AILOG-01 logs every AI request).
export const metadata: Metadata = { title: "Pengaturan" };

const switches = [
  {
    name: "emailViewingReminders",
    title: "Pengingat viewing",
    hint: "H-1 dan 2 jam sebelum jadwal",
    on: true,
  },
  {
    name: "emailReportOutcomes",
    title: "Hasil laporan",
    hint: "Saat laporanmu selesai ditinjau",
    on: true,
  },
  {
    name: "emailNewInquiries",
    title: "Pesan baru",
    hint: "Saat pemilik balas pesanmu",
    on: false,
  },
];

const card = "bg-background flex flex-col gap-4 rounded-lg border p-6";
const title = "text-ink text-xl leading-7 font-semibold";

const fields = [
  { id: "name", label: "Nama", value: "Keisha Putri", help: "Pemilik cuma lihat nama tampilanmu." },
  {
    id: "email",
    label: "Email",
    value: "keisha@mail.ugm.ac.id",
    help: "Masuk lewat Google. Ganti di akun Google-mu.",
    disabled: true,
  },
  {
    id: "phone",
    label: "Nomor HP",
    placeholder: "0812 xxxx xxxx",
    help: "Nggak pernah dibagikan ke pemilik.",
  },
];

export default function Page() {
  return (
    <AccountShell active="/akun/pengaturan">
      <div className="flex items-start gap-6">
        <div className="flex w-[628px] flex-col gap-6">
          <section className={card}>
            <h2 className={title}>Profil</h2>
            {fields.map((f) => (
              <div key={f.id} className="flex flex-col gap-2">
                <label htmlFor={f.id} className="text-ink text-sm font-medium">
                  {f.label}
                </label>
                <input
                  id={f.id}
                  defaultValue={f.value}
                  placeholder={f.placeholder}
                  disabled={f.disabled}
                  aria-describedby={`${f.id}-help`}
                  className="border-border-strong text-ink disabled:bg-muted disabled:text-ink-disabled focus:border-ring h-11 rounded-md border px-3 text-sm outline-none"
                />
                <p id={`${f.id}-help`} className="text-muted-foreground text-xs">
                  {f.help}
                </p>
              </div>
            ))}
            <button type="button" className={`${buttonVariants()} self-start`}>
              Simpan perubahan
            </button>
          </section>

          <section className={card}>
            <h2 className={title}>Akun</h2>
            <div className="flex gap-3">
              <button type="button" className={buttonVariants({ variant: "outline" })}>
                <SignOut aria-hidden />
                Keluar
              </button>
              <button type="button" className={buttonVariants({ variant: "outline" })}>
                <DownloadSimple aria-hidden />
                Download data saya
              </button>
              <button type="button" className={buttonVariants({ variant: "destructive" })}>
                <Trash aria-hidden />
                Hapus akun
              </button>
            </div>
            <p className="text-muted-foreground text-xs">
              Hapus akun menghapus data pribadimu. Ulasan dan pesan tetap ada dengan nama
              &quot;Pengguna terhapus&quot;.
            </p>
          </section>
        </div>

        <div className="flex flex-1 flex-col gap-6">
          <section className={card}>
            <h2 className={title}>Notifikasi email</h2>
            {switches.map((s) => (
              <label key={s.name} className="flex cursor-pointer items-center gap-4">
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-ink text-sm font-semibold">{s.title}</span>
                  <span className="text-muted-foreground text-xs">{s.hint}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  name={s.name}
                  defaultChecked={s.on}
                  className="bg-border checked:bg-primary focus-visible:ring-ring relative h-6 w-11 cursor-pointer appearance-none rounded-full transition-colors outline-none before:absolute before:top-[3px] before:left-[3px] before:size-[18px] before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-5 focus-visible:ring-2"
                />
              </label>
            ))}
          </section>

          <section className={card}>
            <h2 className={title}>Laporan saya</h2>
            <div className="flex items-center gap-3">
              <div className="flex flex-1 flex-col gap-0.5">
                <p className="text-ink text-sm font-semibold">Kos Anggrek Sagan</p>
                <p className="text-muted-foreground text-xs">Harga menyesatkan, 2 Nov 2026</p>
              </div>
              <StatusBadge tone="pending" icon={Info}>
                Sedang ditinjau
              </StatusBadge>
            </div>
          </section>

          <div className="bg-background flex gap-3 rounded-md border px-4 py-3 text-sm">
            <Info size={20} className="text-icon shrink-0" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <p className="text-ink font-semibold">Soal obrolan AI</p>
              <p className="text-ink-soft">
                Permintaan ke AI dicatat untuk keamanan, dan nggak dipakai buat melatih model.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AccountShell>
  );
}
