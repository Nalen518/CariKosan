"use client";

import { Check } from "@phosphor-icons/react";

// Interactive versions of the admin-parts pieces (Figma 28–31): filter pills and the note field.

export function Pills<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          aria-pressed={it.value === value}
          onClick={() => onChange(it.value)}
          className="border-border-strong bg-background text-ink aria-pressed:border-primary aria-pressed:bg-brand-subtle aria-pressed:text-primary flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium"
        >
          {it.value === value && <Check size={16} aria-hidden />}
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Note({
  label,
  placeholder,
  value,
  onChange,
  id,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  id: string;
}) {
  return (
    <label htmlFor={id} className="text-ink flex flex-col gap-2 text-sm font-semibold">
      {label}
      <input
        id={id}
        maxLength={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="border-border-strong placeholder:text-muted-foreground focus:border-ring h-11 rounded-md border px-3 text-sm font-normal outline-none"
      />
    </label>
  );
}

/** "kemarin" / "5 jam lalu" style age for queue rows. */
export function ageLabel(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  return days === 1 ? "kemarin" : `${days} hari lalu`;
}
