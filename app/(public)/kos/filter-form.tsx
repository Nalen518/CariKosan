"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { formDataToRaw, toListingQuery, toQueryString } from "@/lib/search-params";

export const FILTER_FORM_ID = "filter-form";

/**
 * FR-FLT-01/03: a GET form whose state is the URL. Changes apply right away ("Hasil langsung berubah
 * saat filter diganti"); typed prices wait until typing pauses. Without JS it still submits as GET.
 */
export function FilterForm({
  children,
  className,
  keep,
}: {
  children: React.ReactNode;
  className?: string;
  /** Params to carry over that are not form fields (e.g. view=peta). */
  keep?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function apply(form: HTMLFormElement) {
    clearTimeout(timer.current);
    const query = toListingQuery(formDataToRaw(new FormData(form)));
    delete query.page; // a new filter starts at page 1
    startTransition(() =>
      router.replace(`${pathname}${toQueryString({ ...query, ...keep })}`, { scroll: false }),
    );
  }

  return (
    <form
      id={FILTER_FORM_ID}
      action={pathname}
      aria-label="Filter"
      aria-busy={pending}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onBlur={(e) => {
        // Show typed prices as "1.500.000" once the field is left.
        const el = e.target;
        if (el instanceof HTMLInputElement && el.inputMode === "numeric") {
          const digits = el.value.replace(/\D/g, "");
          el.value = digits ? Number(digits).toLocaleString("id-ID") : "";
        }
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        const typed = e.target instanceof HTMLInputElement && e.target.inputMode === "numeric";
        clearTimeout(timer.current);
        if (typed) timer.current = setTimeout(() => apply(form), 600);
        else apply(form);
      }}
    >
      {keep &&
        Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
    </form>
  );
}

/** Clears every field and shows all listings. */
export function ResetButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={(e) => {
        const form = e.currentTarget.form;
        if (!form) return;
        for (const el of Array.from(form.elements)) {
          if (el instanceof HTMLInputElement) {
            if (el.type === "checkbox" || el.type === "radio") el.checked = false;
            else if (el.type !== "hidden") el.value = "";
          } else if (el instanceof HTMLSelectElement) {
            el.selectedIndex = 0;
          }
        }
        form.requestSubmit();
      }}
    >
      Reset
    </button>
  );
}

/** FR-FLT-05 sort, placed outside the form but submitted with it. */
export function SortSelect({
  value,
  options,
  className,
}: {
  value: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="sr-only">Urutkan</span>
      <select
        name="sort"
        form={FILTER_FORM_ID}
        defaultValue={value}
        className="cursor-pointer bg-transparent outline-none"
        onChange={() =>
          (document.getElementById(FILTER_FORM_ID) as HTMLFormElement | null)?.requestSubmit()
        }
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
