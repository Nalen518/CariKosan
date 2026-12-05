import Link from "next/link";
import { Calendar, Heart, SlidersHorizontal, Star } from "@phosphor-icons/react/dist/ssr";

// Figma "Account Tabs" (My Account): Saved, My Viewings, My Reviews, Settings (IA v2 §3.1).
const tabs = [
  { href: "/akun/tersimpan", label: "Tersimpan", icon: Heart },
  { href: "/akun/viewing", label: "Viewing saya", icon: Calendar },
  { href: "/akun/ulasan", label: "Ulasan saya", icon: Star },
  { href: "/akun/pengaturan", label: "Pengaturan", icon: SlidersHorizontal },
];

export function AccountTabs({ active }: { active: string }) {
  return (
    <nav
      aria-label="Akun saya"
      className="flex gap-6 overflow-x-auto border-b whitespace-nowrap lg:gap-8"
    >
      {tabs.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === active ? "page" : undefined}
          className="text-ink-soft hover:text-ink aria-[current=page]:border-primary aria-[current=page]:text-ink [&[aria-current=page]>svg]:text-primary -mb-px flex items-center gap-2 pb-3.5 text-sm font-medium aria-[current=page]:border-b-2 aria-[current=page]:font-semibold"
        >
          <Icon size={18} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
