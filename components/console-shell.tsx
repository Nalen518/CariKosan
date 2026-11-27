import Link from "next/link";
import {
  Calendar,
  Chat,
  ChatText,
  ClockCounterClockwise,
  Flag,
  House,
  IdentificationCard,
  List,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
  User,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { Logo } from "@/components/site-header";

type NavItem = { href: string; label: string; icon: Icon; count?: number };
type Console = {
  subtitle: string;
  user: { initials: string; name: string; role: string };
  nav: NavItem[];
};

// Figma "Console Sidebar" (UI-5). Counts and user are the Figma persona until the API is wired.
const consoles: Record<"owner" | "admin", Console> = {
  owner: {
    subtitle: "Konsol pemilik",
    user: { initials: "IS", name: "Ibu Sri", role: "Pemilik kos" },
    nav: [
      { href: "/pemilik/listing", label: "Kos saya", icon: House },
      { href: "/pemilik/pesan", label: "Pesan masuk", icon: Chat, count: 3 },
      { href: "/pemilik/jadwal", label: "Jadwal viewing", icon: Calendar, count: 2 },
      { href: "/pemilik/verifikasi", label: "Status verifikasi", icon: ShieldCheck },
      { href: "/akun/pengaturan", label: "Pengaturan", icon: SlidersHorizontal },
    ],
  },
  admin: {
    subtitle: "Konsol admin",
    user: { initials: "AD", name: "Admin CariKosan", role: "Tim operasional" },
    // FR-MOD-05: queue counts. Audit log added per FR-MOD-01/04 + ADM-12 (Figma had none).
    nav: [
      { href: "/admin/moderasi", label: "Moderasi listing", icon: List, count: 7 },
      {
        href: "/admin/verifikasi",
        label: "Verifikasi pemilik",
        icon: IdentificationCard,
        count: 4,
      },
      { href: "/admin/laporan", label: "Laporan", icon: Flag, count: 3 },
      { href: "/admin/ai-logs", label: "Log AI", icon: ChatText },
      { href: "/admin/pengguna", label: "Pengguna", icon: User },
      { href: "/admin/audit", label: "Audit log", icon: ClockCounterClockwise },
    ],
  },
};

export function ConsoleShell({
  console: kind,
  active,
  flush = false,
  children,
}: {
  console: keyof typeof consoles;
  active: string;
  flush?: boolean;
  children: React.ReactNode;
}) {
  const c = consoles[kind];
  return (
    <div className="bg-cream flex min-h-screen">
      <aside className="bg-background sticky top-0 flex h-screen w-[264px] shrink-0 flex-col justify-between border-r px-5 py-6">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Logo />
            <p className="text-muted-foreground text-xs font-medium">{c.subtitle}</p>
          </div>
          <nav className="flex flex-col gap-1">
            {c.nav.map(({ href, label, icon: Icon, count }) => {
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={href === active ? "page" : undefined}
                  className="text-ink-soft hover:bg-muted aria-[current=page]:bg-brand-subtle aria-[current=page]:text-primary flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium aria-[current=page]:font-semibold"
                >
                  <Icon size={20} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {count ? (
                    <span className="bg-primary rounded-full px-[7px] py-px text-xs font-medium text-white">
                      {count}
                      <span className="sr-only"> baru</span>
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2.5 border-t pt-4">
          <span className="bg-brand-subtle text-primary grid size-9 place-items-center rounded-full text-xs font-medium">
            {c.user.initials}
          </span>
          <div className="flex flex-1 flex-col">
            <span className="text-ink text-sm font-semibold">{c.user.name}</span>
            <span className="text-muted-foreground text-xs">{c.user.role}</span>
          </div>
          <button type="button" aria-label="Keluar" className="text-icon hover:text-ink">
            <SignOut size={20} />
          </button>
        </div>
      </aside>
      <main className={flush ? "min-w-0 flex-1" : "flex flex-1 flex-col gap-6 px-10 pt-8 pb-12"}>
        {children}
      </main>
    </div>
  );
}
