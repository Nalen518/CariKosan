import Image from "next/image";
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
      ["Cara kerja AI", "/tentang"],
      ["Cara verifikasi", "/tentang/verifikasi"],
      ["AI yang bertanggung jawab", "/tentang/ai-bertanggung-jawab"],
      ["Tim pengembang", "/tentang/tim"],
      ["Kebijakan privasi", "/privasi"],
    ],
  },
];

// roofline = Figma "Roofline strip": quiet pages only (About, Write review)
export function SiteFooter({ roofline = false }: { roofline?: boolean }) {
  return (
    <footer className="bg-cream relative flex flex-col gap-8 border-t px-4 pt-12 pb-10 lg:px-20">
      {roofline && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-full h-[200px] overflow-hidden"
        >
          <div className="absolute inset-x-0 -bottom-40 h-[480px] opacity-14 mix-blend-multiply">
            <Image src="/images/roofline.png" alt="" fill sizes="100vw" className="object-cover" />
          </div>
        </div>
      )}
      <div className="flex flex-col items-start justify-between gap-8 lg:flex-row">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="text-ink-soft text-sm">Kos terverifikasi untuk mahasiswa Jogja.</p>
        </div>
        <div className="flex flex-wrap gap-x-16 gap-y-8 text-sm">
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
