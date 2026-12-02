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
  SlidersHorizontal,
  User,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { Logo } from "@/components/site-header";
import { SignOutButton } from "@/components/sign-out-button";
import { ConsoleUser, NavCount, type CountSource } from "@/components/console-live";

type NavItem = { href: string; label: string; icon: Icon; count?: CountSource };
type Console = {
  subtitle: string;
  roleLabel: string;
  nav: NavItem[];
};

// Figma "Console Sidebar" (UI-5). User (ME-01) and counts (FR-MOD-05 queues, inbox) are live.
const consoles: Record<"owner" | "admin", Console> = {
  owner: {
    subtitle: "Konsol pemilik",
    roleLabel: "Pemilik kos",
    nav: [
      { href: "/pemilik/listing", label: "Kos saya", icon: House },
      { href: "/pemilik/pesan", label: "Pesan masuk", icon: Chat, count: "inbox-unread" },
      {
        href: "/pemilik/jadwal",
        label: "Jadwal viewing",
        icon: Calendar,
        count: "viewing-requests",
      },
      { href: "/pemilik/verifikasi", label: "Status verifikasi", icon: ShieldCheck },
      { href: "/akun/pengaturan", label: "Pengaturan", icon: SlidersHorizontal },
    ],
  },
  admin: {
    subtitle: "Konsol admin",
    roleLabel: "Tim operasional",
    // FR-MOD-05: queue counts. Audit log added per FR-MOD-01/04 + ADM-12 (Figma had none).
    nav: [
      { href: "/admin/moderasi", label: "Moderasi listing", icon: List, count: "admin-listings" },
      {
        href: "/admin/verifikasi",
        label: "Verifikasi pemilik",
        icon: IdentificationCard,
        count: "admin-verifications",
      },
      { href: "/admin/laporan", label: "Laporan", icon: Flag, count: "admin-reports" },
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
                  {count && <NavCount source={count} />}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2.5 border-t pt-4">
          <ConsoleUser roleLabel={c.roleLabel} />
          <SignOutButton iconOnly className="text-icon hover:text-ink" />
        </div>
      </aside>
      <main className={flush ? "min-w-0 flex-1" : "flex flex-1 flex-col gap-6 px-10 pt-8 pb-12"}>
        {children}
      </main>
    </div>
  );
}
