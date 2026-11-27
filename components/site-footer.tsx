import Link from "next/link";
import { Logo } from "@/components/site-header";

const columns = [
  {
    title: "Cari kos",
    links: [
      ["Pakai AI", "/cari"],
      ["Pakai filter", "/kos"],
      ["Peta", "/kos?view=peta"],
      ["Bandingkan", "/bandingkan"],
    ],
  },
  {
    title: "Pemilik kos",
    links: [
      ["Pasang iklan", "/pemilik/listing"],
      ["Verifikasi KTP", "/pemilik/verifikasi"],
      ["Kelola viewing", "/pemilik/jadwal"],
    ],
  },
  {
    title: "Tentang",
    links: [
      ["Cara kerja AI", "/tentang?bagian=cara-kerja-ai"],
      ["Cara verifikasi", "/tentang?bagian=verifikasi"],
      ["AI yang bertanggung jawab", "/tentang?bagian=ai-bertanggung-jawab"],
    ],
  },
];

// roofline = Figma "Roofline strip": quiet pages only (About, Write review)
export function SiteFooter({ roofline = false }: { roofline?: boolean }) {
  return (
    <footer className="bg-cream relative flex flex-col gap-8 border-t px-20 pt-12 pb-10">
      {roofline && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-full h-[200px] overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative strip */}
          <img
            src="/images/roofline.png"
            alt=""
            className="absolute -bottom-40 h-[480px] w-full object-cover opacity-14 mix-blend-multiply"
          />
        </div>
      )}
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="text-ink-soft text-sm">Kos terverifikasi untuk mahasiswa Jogja.</p>
        </div>
        <div className="flex gap-16 text-sm">
          {columns.map((c) => (
            <div key={c.title} className="flex flex-col gap-2.5">
              <p className="text-ink font-semibold">{c.title}</p>
              {c.links.map(([label, href]) => (
                <Link key={href} href={href} className="text-ink-soft hover:text-ink">
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground text-xs">© 2026 CariKosan. Proyek PAW, DTETI UGM.</p>
    </footer>
  );
}
