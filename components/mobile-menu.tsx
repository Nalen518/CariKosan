"use client";

import { Suspense, useEffect, useRef, type RefObject } from "react";
import { usePathname } from "next/navigation";
import { List, X } from "@phosphor-icons/react";

/** Closes the menu after a navigation. Reads the URL, so it must stay inside <Suspense> (Cache Components). */
function CloseOnNavigate({ menu }: { menu: RefObject<HTMLDetailsElement | null> }) {
  const pathname = usePathname();
  useEffect(() => menu.current?.removeAttribute("open"), [menu, pathname]);
  return null;
}

// Hamburger for screens below lg (NFR-A11Y-04). Native <details>, so it opens without JS state.
// The panel is display:none while closed: Chrome still lays out closed <details> content, which
// would widen the page. The parent must be `relative` (the panel hangs under it).
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} className="group lg:hidden">
      <Suspense fallback={null}>
        <CloseOnNavigate menu={ref} />
      </Suspense>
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
