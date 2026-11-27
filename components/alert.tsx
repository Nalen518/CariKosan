import { Check, Info, Warning } from "@phosphor-icons/react/dist/ssr";

// Figma "Alert": Info (e.g. AI grounding note), Warning (contact sharing), Success (request sent).
const tones = {
  info: { box: "bg-background border", icon: Info, iconClass: "text-icon" },
  warning: { box: "bg-sogan-subtle", icon: Warning, iconClass: "text-sogan" },
  success: { box: "bg-success-subtle", icon: Check, iconClass: "text-success-icon" },
};

export function Alert({
  tone,
  title,
  role,
  children,
}: {
  tone: keyof typeof tones;
  title: string;
  role?: "alert";
  children: React.ReactNode;
}) {
  const { box, icon: Icon, iconClass } = tones[tone];
  return (
    <div role={role} className={`flex gap-3 rounded-md px-4 py-3 text-sm ${box}`}>
      <Icon size={20} className={`shrink-0 ${iconClass}`} aria-hidden />
      <div className="flex flex-col gap-0.5">
        <p className="text-ink font-semibold">{title}</p>
        <p className="text-ink-soft">{children}</p>
      </div>
    </div>
  );
}
