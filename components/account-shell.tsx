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
      <SiteHeader reminder={reminder} />
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-6 pb-12 lg:px-20 lg:pt-8 lg:pb-[72px]">
        <h1 className="page-title">Akun saya</h1>
        <AccountTabs active={active} />
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
