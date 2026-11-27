import type { Metadata } from "next";
import { Calendar, Check, Info, PaperPlaneRight } from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 24 Owner Inbox. FR-CHAT-02/04 (unread first, snippet), FR-VIEW-07 (confirm from the thread),
// FR-AUTH-05 (no phone/email shown). API INQ-02/03/04, VW-05, VW-07. Mockup: nothing is sent.
export const metadata: Metadata = { title: "Pesan Masuk" };

const threads = [
  {
    name: "Keisha",
    room: "Kamar 1",
    at: "09.42",
    text: "Boleh. Tamu perempuan boleh menginap nggak, Bu?",
    unread: true,
  },
  {
    name: "Nadia R.",
    room: "Kamar 2",
    at: "Kemarin",
    text: "Listriknya token atau ikut sewa, Bu?",
    unread: true,
  },
  {
    name: "Dimas",
    room: "Kamar 5",
    at: "Kemarin",
    text: "Kalau bayar 6 bulan ada diskon?",
    unread: true,
  },
  {
    name: "Salsa",
    room: "Kamar 3",
    at: "Sen",
    text: "Makasih Bu, saya jadi ambil ya.",
    unread: false,
  },
  { name: "Fikri", room: "Kamar 6", at: "2 Nov", text: "Kamar mandinya di dalam?", unread: false },
];

const messages = [
  { mine: false, text: "Halo Bu, kamar yang Rp1.450.000 masih ada?", at: "09.12" },
  { mine: true, text: "Masih ada 1 kamar di lantai 1, Mbak. Mau lihat langsung?", at: "09.40" },
  { mine: false, text: "Boleh. Tamu perempuan boleh menginap nggak, Bu?", at: "09.42" },
];

const pill = "flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium";
const pillOff = `${pill} border-border-strong bg-background text-ink`;
const avatar = "bg-muted text-ink-soft grid shrink-0 place-items-center rounded-full";

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/pesan" flush>
      <div className="flex h-screen">
        <section className="bg-background flex w-[380px] shrink-0 flex-col overflow-y-auto border-r">
          <div className="flex flex-col gap-4 px-6 pt-8 pb-5">
            <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
              Pesan masuk
            </h1>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={pillOff}>
                Semua
              </button>
              <button
                type="button"
                aria-pressed
                className={`${pill} border-primary bg-brand-subtle text-primary`}
              >
                <Check size={16} aria-hidden />
                Belum dibalas (3)
              </button>
              <button type="button" className={pillOff}>
                Viewing
              </button>
            </div>
          </div>
          <ul className="border-t">
            {threads.map((t, i) => (
              <li key={t.name}>
                <button
                  type="button"
                  aria-current={i === 0 ? "true" : undefined}
                  className="hover:bg-cream aria-[current=true]:bg-cream aria-[current=true]:border-l-primary flex w-full gap-3 border-b border-l-[3px] border-l-transparent px-6 py-4 text-left"
                >
                  <span className={`${avatar} size-10 text-xs`}>{t.name[0]}</span>
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-2">
                      <span className="text-ink text-sm font-semibold">{t.name}</span>
                      <span className="text-muted-foreground flex-1 text-xs">{t.room}</span>
                      <span className="text-muted-foreground text-xs">{t.at}</span>
                    </span>
                    <span className={`text-sm ${t.unread ? "text-ink" : "text-ink-soft"}`}>
                      {t.text}
                    </span>
                  </span>
                  {t.unread && (
                    <span
                      className="bg-primary size-2 shrink-0 rounded-full"
                      aria-label="Belum dibaca"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex min-w-0 flex-1 flex-col" aria-label="Percakapan dengan Keisha">
          <div className="bg-background flex items-center gap-3 border-b px-7 py-5">
            <span className={`${avatar} size-11 text-xs`}>K</span>
            <div className="flex flex-1 flex-col">
              <h2 className="text-ink text-xl leading-7 font-semibold">Keisha</h2>
              <p className="text-ink-soft text-xs">Tanya soal Kamar 1. Akun terverifikasi email.</p>
            </div>
            <StatusBadge tone="pending" icon={Info}>
              Minta viewing Sel 4 Nov, 10.00
            </StatusBadge>
          </div>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-7">
            {messages.map((m) => (
              <div
                key={m.at}
                className={`flex flex-col gap-1 ${m.mine ? "items-end" : "items-start"}`}
              >
                <p
                  className={`rounded-lg px-3.5 py-2.5 text-sm ${m.mine ? "bg-ink text-white" : "bg-background text-ink border"}`}
                >
                  {m.text}
                </p>
                <span className="text-muted-foreground text-xs">{m.at}</span>
              </div>
            ))}
            <div className="border-sogan bg-sogan-subtle flex items-center gap-3 rounded-[12px] border px-4 py-3.5">
              <Calendar size={20} className="text-sogan" aria-hidden />
              <div className="flex flex-1 flex-col gap-0.5">
                <p className="text-ink text-sm font-semibold">
                  Keisha minta viewing Selasa, 4 Nov, 10.00
                </p>
                <p className="text-ink-soft text-xs">Konfirmasi sebelum Rab 5 Nov, 09.12</p>
              </div>
              <button type="button" className={buttonVariants({ variant: "outline" })}>
                Tawarkan jam lain
              </button>
              <button type="button" className={buttonVariants()}>
                <Check aria-hidden />
                Konfirmasi
              </button>
            </div>
          </div>
          <div className="bg-background flex items-center gap-3 border-t px-7 py-4">
            <button type="button" className={pillOff}>
              Boleh, maks 2 malam
            </button>
            <div className="border-border-strong focus-within:border-ring flex flex-1 items-center gap-3 rounded-md border py-2 pr-2 pl-4">
              <input
                aria-label="Tulis balasan"
                placeholder="Tulis balasan"
                maxLength={2000}
                className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-sm outline-none"
              />
              <button
                type="button"
                aria-label="Kirim"
                className="bg-primary hover:bg-brand-hover grid size-9 place-items-center rounded-sm text-white"
              >
                <PaperPlaneRight size={18} />
              </button>
            </div>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
