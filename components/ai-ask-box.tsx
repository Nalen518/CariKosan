import { PaperPlaneRight } from "@phosphor-icons/react/dist/ssr";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Figma "AI Search Box" / Hero (Home, guest and logged in). FR-HOME-01 → /cari (AI-01).
export function AiHeroBox({ placeholder, className }: { placeholder: string; className?: string }) {
  return (
    <form
      action="/cari"
      className={cn(
        "border-border-strong bg-background focus-within:border-ring flex w-full items-center gap-3 rounded-lg border-[1.5px] py-3 pr-3 pl-5 shadow-[0_8px_12px_rgb(15_23_42/0.08)]",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon, not in Phosphor */}
      <img src="/images/icon-chat-ai.svg" alt="" width={24} height={24} />
      <input
        name="q"
        required
        maxLength={1000}
        aria-label="Ceritain kos yang kamu cari"
        placeholder={placeholder}
        className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-base outline-none"
      />
      <button type="submit" className={buttonVariants({ size: "lg" })}>
        <PaperPlaneRight aria-hidden />
        Cari
      </button>
    </form>
  );
}

// Figma "AI Search Box" / Compact (docked AI panel on Results and Compare).
export function AiAskBox({
  action,
  label,
  placeholder,
  className,
}: {
  action: string;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      className={cn(
        "border-border-strong bg-background focus-within:border-ring flex items-center gap-3 rounded-md border py-2 pr-2 pl-3",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
      <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
      <input
        name="q"
        required
        maxLength={1000}
        aria-label={label}
        placeholder={placeholder}
        className="text-ink placeholder:text-muted-foreground min-w-0 flex-1 text-sm outline-none"
      />
      <button
        type="submit"
        aria-label="Kirim"
        className="bg-primary hover:bg-brand-hover grid size-9 place-items-center rounded-sm text-white"
      >
        <PaperPlaneRight size={18} />
      </button>
    </form>
  );
}
