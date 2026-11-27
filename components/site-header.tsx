import Link from "next/link";
import { Calendar, CaretDown, Heart } from "@phosphor-icons/react/dist/ssr";
import { buttonVariants } from "@/components/ui/button";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="CariKosan, ke beranda">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
      <img src="/images/logo-mark.svg" alt="" width={32} height={32} />
      <span className="text-ink text-[22px] leading-7 font-bold tracking-[-0.5px]">
        cari<span className="text-primary">kosan</span>
      </span>
    </Link>
  );
}

const links = [
  { href: "/kos", label: "Cari kos" },
  { href: "/bandingkan", label: "Bandingkan" },
  { href: "/tentang", label: "Tentang" },
];

// Figma "Navbar" role variants. shortcut: tenant name is the Figma persona until ME-01 is wired
export function SiteHeader({
  active,
  role = "guest",
  reminder,
}: {
  active?: string;
  role?: "guest" | "tenant";
  /** Figma "Show reminder": next confirmed viewing, e.g. "Viewing Selasa 10.00" */
  reminder?: string;
}) {
  return (
    <header className="bg-background relative flex h-[72px] items-center justify-between border-b px-20">
      <div className="flex items-center gap-10">
        <Logo />
        <nav className="flex gap-8 text-sm font-medium">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className="text-ink-soft hover:text-ink aria-[current=page]:text-ink"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      {role === "tenant" ? (
        <div className="flex items-center gap-3">
          {reminder && (
            <Link
              href="/akun/viewing"
              className="bg-sogan-subtle text-sogan-text flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
            >
              <Calendar size={16} className="text-sogan" aria-hidden />
              {reminder}
            </Link>
          )}
          <Link href="/akun/tersimpan" className={buttonVariants({ variant: "ghost" })}>
            <Heart aria-hidden />
            Tersimpan
          </Link>
          <button
            type="button"
            aria-label="Notifikasi, ada yang belum dibaca"
            className="rounded-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Figma bell with unread dot */}
            <img src="/images/icon-notifications.svg" alt="" width={40} height={40} />
          </button>
          <Link
            href="/akun/pengaturan"
            className="text-ink flex items-center gap-2 text-sm font-medium"
          >
            <span className="bg-brand-subtle text-primary grid size-9 place-items-center rounded-full font-semibold">
              K
            </span>
            Keisha
            <CaretDown size={16} aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Link href="/pemilik/listing" className={buttonVariants({ variant: "ghost" })}>
            Untuk pemilik kos
          </Link>
          <Link href="/masuk" className={buttonVariants({ variant: "outline" })}>
            Masuk
          </Link>
          <Link href="/masuk?mode=daftar" className={buttonVariants()}>
            Daftar
          </Link>
        </div>
      )}
    </header>
  );
}
