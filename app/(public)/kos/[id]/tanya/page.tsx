import type { Metadata } from "next";
import { LockKey, PaperPlaneRight, ShieldCheck, Warning } from "@phosphor-icons/react/dist/ssr";
import { Drawer, DrawerClose } from "@/components/drawer";
import { StatusBadge } from "@/components/status-badge";
import ListingDetail from "../page";

// Figma 13 Ask Owner: chat drawer over Listing Detail. FR-CHAT-01 (no phone/email shown),
// FR-CHAT-03 (contact-detail warning, D-8 warn-then-allow), FR-CHAT-05 (separate from AI chat).
// API INQ-01/03/04 + Realtime. Mockup: Figma thread and the warning state; sending is not wired.
export const metadata: Metadata = { title: "Tanya Pemilik" };

const id = "kos-melati-sagan";
const messages = [
  { from: "me", text: "Halo Bu, kamar yang Rp1.450.000 masih ada?", at: "09.12" },
  { from: "owner", text: "Masih ada 1 kamar di lantai 1, Mbak. Mau lihat langsung?", at: "09.40" },
  { from: "me", text: "Boleh. Tamu perempuan boleh menginap nggak, Bu?", at: "09.42" },
  { from: "owner", text: "Boleh maksimal 2 malam, lapor dulu ke saya ya.", at: "10.05" },
];
const quick = ["Boleh bawa motor?", "Listrik token atau ikut sewa?", "Bisa bayar per 6 bulan?"];

export default function Page() {
  return (
    <>
      <ListingDetail />
      <Drawer label="Chat dengan Ibu Sri" closeHref={`/kos/${id}`} layout="bare">
        <div className="flex items-center gap-3 border-b pt-5 pr-5 pb-4 pl-6">
          <span className="bg-brand-subtle text-primary grid size-10 shrink-0 place-items-center rounded-full text-xs font-medium">
            IS
          </span>
          <div className="flex flex-1 flex-col gap-0.5">
            <p className="flex items-center gap-1.5">
              <span className="text-ink font-semibold">Ibu Sri</span>
              <StatusBadge tone="success" icon={ShieldCheck}>
                KTP terverifikasi
              </StatusBadge>
            </p>
            <p className="text-ink-soft text-xs">Kos Melati Sagan. Biasanya balas dalam 2 jam.</p>
          </div>
          <DrawerClose href={`/kos/${id}`} />
        </div>

        <div className="flex flex-1 flex-col items-center gap-3 overflow-y-auto px-6 pt-5 pb-4">
          <p className="text-muted-foreground text-xs">Hari ini</p>
          <ol className="flex w-full flex-col gap-3" aria-label="Pesan">
            {messages.map((m) => (
              <li
                key={m.at}
                className={`flex flex-col gap-1 ${m.from === "me" ? "items-end" : "items-start"}`}
              >
                <p
                  className={`w-[328px] rounded-lg px-3.5 py-2.5 text-sm ${
                    m.from === "me" ? "bg-ink text-white" : "bg-muted text-ink"
                  }`}
                >
                  <span className="sr-only">{m.from === "me" ? "Kamu: " : "Ibu Sri: "}</span>
                  {m.text}
                </p>
                <span className="text-muted-foreground text-xs">{m.at}</span>
              </li>
            ))}
          </ol>
          <div className="flex w-full flex-wrap gap-2">
            {quick.map((q) => (
              <button
                key={q}
                type="button"
                className="border-border-strong bg-background text-ink hover:bg-muted flex h-9 items-center rounded-full border px-4 text-sm font-medium"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t px-6 pt-4 pb-5">
          {/* FR-CHAT-03: shown when the draft has a phone/email/WA link (INQ-04 422 CONTACT_DETAILS_DETECTED) */}
          <div role="alert" className="bg-sogan-subtle flex gap-3 rounded-md px-4 py-3 text-sm">
            <Warning size={20} className="text-sogan shrink-0" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <p className="text-ink font-semibold">Jangan kirim nomor HP dulu</p>
              <p className="text-ink-soft">
                Kami lihat ada nomor HP di pesanmu. Ngobrol di sini aja sampai kamu yakin, biar aman
                dari penipuan.
              </p>
            </div>
          </div>
          <div className="border-destructive flex items-center gap-2.5 rounded-[12px] border-[1.5px] py-2 pr-2 pl-4">
            <input
              aria-label="Tulis pesan ke pemilik"
              aria-invalid="true"
              maxLength={2000}
              defaultValue="Bu, WA saya 0812 3456 7890 ya"
              className="text-ink min-w-0 flex-1 text-sm outline-none"
            />
            <button
              type="button"
              aria-label="Kirim"
              className="bg-primary hover:bg-brand-hover grid size-10 place-items-center rounded-md text-white"
            >
              <PaperPlaneRight size={20} />
            </button>
          </div>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <LockKey size={14} aria-hidden />
            Nomor HP kamu dan pemilik disembunyikan.
          </p>
        </div>
      </Drawer>
    </>
  );
}
