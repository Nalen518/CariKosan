"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { List, X } from "@phosphor-icons/react";

// Hamburger for screens below lg (NFR-A11Y-04). Native <details>, so it opens without JS state;
// it closes itself after a navigation. The panel is display:none while closed: Chrome still lays out
// closed <details> content, which would widen the page. The parent must be `relative` (the panel hangs under it).
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  useEffect(() => ref.current?.removeAttribute("open"), [pathname]);
  return (
    <details ref={ref} className="group lg:hidden">
      <summary
        aria-label="Menu"
        className="text-ink hover:bg-muted grid size-10 cursor-pointer list-none place-items-center rounded-md [&::-webkit-details-marker]:hidden"
      >
        <List size={24} className="group-open:hidden" aria-hidden />
        <X size={24} className="hidden group-open:block" aria-hidden />
      </summary>
      <div className="bg-background absolute inset-x-0 top-full z-40 hidden max-h-[calc(100dvh-64px)] flex-col gap-4 overflow-y-auto border-b px-4 py-4 shadow-[0_16px_40px_-8px_rgb(15_23_42/0.14)] group-open:flex">
        {children}
      </div>
    </details>
  );
}
