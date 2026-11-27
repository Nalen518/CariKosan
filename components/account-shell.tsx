import { AccountTabs } from "@/components/account-tabs";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// Figma "Akun saya" frame shared by pages 16, 17, 19, 20.
export function AccountShell({
  active,
  reminder,
  children,
}: {
  active: string;
  reminder?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader role="tenant" reminder={reminder} />
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-20 pt-8 pb-[72px]">
        <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">Akun saya</h1>
        <AccountTabs active={active} />
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
