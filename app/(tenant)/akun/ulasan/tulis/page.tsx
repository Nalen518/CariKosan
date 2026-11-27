import type { Metadata } from "next";
import Link from "next/link";
import { Check, Info, PaperPlaneRight } from "@phosphor-icons/react/dist/ssr";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StarInput } from "@/components/star-input";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 18 Write Review. FR-REV-01 (1–5 stars + text after a completed viewing), FR-REV-02 (hidden until
// the owner confirms the stay), D-7. API REV-02 (text 20–2000 chars).
// Follows the SRD over Figma: no per-category stars, "first name only" toggle or draft (not in REV-02).
export const metadata: Metadata = { title: "Tulis Ulasan" };

const tips = [
  "Ceritain hal yang nggak kelihatan di foto",
  "Sebut kelebihan dan kekurangan",
  "Tulis kondisi sekarang, bukan dulu",
];

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader role="tenant" />
      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-20 pt-6 pb-[72px]">
        <Link href="/akun/viewing" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
          Kembali ke viewing saya
        </Link>
        <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">Tulis ulasan</h1>

        <div className="flex items-start gap-8">
          <div className="bg-background flex w-[868px] flex-col gap-6 rounded-lg border p-6">
            <div className="bg-cream flex items-center gap-3.5 rounded-[12px] p-3.5">
              <span className="bg-placeholder h-14 w-[72px] rounded-[8px]" />
              <div className="flex flex-col gap-1.5">
                <p className="text-ink font-semibold">Wisma Asri Karangwuni</p>
                <StatusBadge tone="success" icon={Check}>
                  Viewing selesai, 20 Okt 2026
                </StatusBadge>
              </div>
            </div>

            <StarInput legend="Secara keseluruhan gimana?" name="rating" />

            <div className="flex flex-col gap-2">
              <label htmlFor="text" className="text-ink font-semibold">
                Ceritain pengalamanmu
              </label>
              <textarea
                id="text"
                name="text"
                minLength={20}
                maxLength={2000}
                aria-describedby="text-help"
                placeholder="Kamarnya bersih dan sesuai foto. Parkiran agak sempit kalau malam, tapi aman karena ada gerbang."
                className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-[140px] resize-none rounded-md border px-4 py-3.5 text-sm outline-none"
              />
              <p id="text-help" className="text-muted-foreground text-xs">
                20 sampai 2.000 karakter. Jangan tulis nomor HP atau nama lengkap orang lain.
              </p>
            </div>

            <div className="flex justify-end">
              <Link href="/akun/ulasan" className={buttonVariants({ size: "lg" })}>
                <PaperPlaneRight aria-hidden />
                Kirim ulasan
              </Link>
            </div>
          </div>

          <aside className="flex w-[380px] flex-col gap-4">
            <section className="bg-background flex flex-col gap-4 rounded-lg border p-6">
              <h2 className="text-ink font-semibold">Ulasan yang membantu</h2>
              <ul className="flex flex-col gap-4">
                {tips.map((t) => (
                  <li key={t} className="text-ink-soft flex items-center gap-2.5 text-sm">
                    <Check size={18} className="text-success-icon" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </section>
            <div className="bg-background flex gap-3 rounded-md border px-4 py-3 text-sm">
              <Info size={20} className="text-icon shrink-0" aria-hidden />
              <div className="flex flex-col gap-0.5">
                <p className="text-ink font-semibold">Kenapa ada badge penghuni?</p>
                <p className="text-ink-soft">
                  Ulasanmu baru tampil setelah pemilik konfirmasi kamu benar tinggal di sini. Jadi
                  nggak ada ulasan titipan.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter roofline />
    </div>
  );
}
