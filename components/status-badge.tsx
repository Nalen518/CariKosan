import type { Icon } from "@phosphor-icons/react";

// Figma "Badge": Verified/Active (success), Pending (sogan), Rejected (danger), Neutral.
const tones = {
  success: "bg-success-subtle text-success [&>svg]:text-success-icon",
  pending: "bg-sogan-subtle text-sogan-text",
  danger: "bg-danger-subtle text-danger-text [&>svg]:text-destructive",
  neutral: "bg-muted text-ink-soft",
};

export function StatusBadge({
  tone,
  icon: IconCmp,
  children,
}: {
  tone: keyof typeof tones;
  icon?: Icon;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {IconCmp && <IconCmp size={14} aria-hidden />}
      {children}
    </span>
  );
}
