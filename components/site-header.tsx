import Link from "next/link";
import { Suspense } from "react";
import { HeaderAccount } from "@/components/header-account";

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

// Figma "Navbar". The right side follows the signed-in user (ME-01), see HeaderAccount.
export function SiteHeader({
  active,
  reminder,
}: {
  active?: string;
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
      {/* usePathname() is runtime data: stream it in so pages stay prerenderable (Cache Components). */}
      <Suspense fallback={<div className="h-10" aria-hidden />}>
        <HeaderAccount reminder={reminder} />
      </Suspense>
    </header>
  );
}
