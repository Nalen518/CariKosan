import Link from "next/link";
import { X } from "@phosphor-icons/react/dist/ssr";

export function DrawerClose({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Tutup"
      className="bg-cream hover:bg-muted grid size-9 shrink-0 place-items-center rounded-full"
    >
      <X size={20} className="text-icon" />
    </Link>
  );
}

// Figma right drawer (480w) over a dimmed page: Book Viewing, Ask Owner, Report.
// layout "form" = padded panel with a title row; "bare" = the page lays out the panel itself (chat).
// shortcut: route-based overlay (closing = navigating to closeHref); no focus trap / Esc until it becomes a client modal
export function Drawer({
  label,
  closeHref,
  layout = "form",
  children,
}: {
  label: string;
  closeHref: string;
  layout?: "form" | "bare";
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50">
      <Link
        href={closeHref}
        tabIndex={-1}
        aria-hidden
        className="bg-ink/45 animate-in fade-in absolute inset-0 duration-200 motion-reduce:animate-none"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`bg-background animate-in slide-in-from-right absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col shadow-[0_16px_40px_-8px_rgb(15_23_42/0.14)] duration-300 motion-reduce:animate-none ${
          layout === "form" ? "gap-6 overflow-y-auto px-4 py-6 sm:px-7" : ""
        }`}
      >
        {layout === "form" && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]">{label}</h2>
            <DrawerClose href={closeHref} />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
