import { Check } from "@phosphor-icons/react/dist/ssr";

// Shared by the admin console pages (Figma 28–31): title, filter pills, row styles, note field.
export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">{title}</h1>
      <p className="text-ink-soft text-sm">{sub}</p>
    </div>
  );
}

// shortcut: the first item shows as active; filtering comes with the API
export function FilterPills({ items, active = 0 }: { items: string[]; active?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((label, i) => (
        <button
          key={label}
          type="button"
          aria-pressed={i === active}
          className="border-border-strong bg-background text-ink aria-pressed:border-primary aria-pressed:bg-brand-subtle aria-pressed:text-primary flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium"
        >
          {i === active && <Check size={16} aria-hidden />}
          {label}
        </button>
      ))}
    </div>
  );
}

export const row =
  "flex w-full items-center gap-4 border-b border-l-[3px] border-l-transparent px-4 py-3.5 text-left last:border-b-0 aria-[current=true]:border-l-primary aria-[current=true]:bg-cream";
export const panel = "bg-background flex shrink-0 flex-col gap-4 rounded-lg border p-6";

export function NoteField({ label, placeholder }: { label: string; placeholder: string }) {
  return (
    <label className="text-ink flex flex-col gap-2 text-sm font-semibold">
      {label}
      <input
        maxLength={500}
        placeholder={placeholder}
        className="border-border-strong placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm font-normal outline-none"
      />
    </label>
  );
}
