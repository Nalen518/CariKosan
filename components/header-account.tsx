"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Calendar, CaretDown, Heart, SquaresFour } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet } from "@/lib/api-client";
import type { Me } from "@/lib/contracts/me";
import type { Paginated } from "@/lib/contracts/common";
import type { Viewing } from "@/lib/contracts/viewings";
import { dayTimeLabel } from "@/lib/format-date";
import { initials } from "@/lib/listing-labels";
import { signInHref } from "@/lib/safe-next";

/** ME-01 for the header; null for guests (401). Shared query key so other components reuse it. */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await apiGet<Me>("/me");
      } catch (err) {
        if (err instanceof ApiProblem && err.problem.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

function Avatar({ me }: { me: Me }) {
  const name = me.displayName ?? "Akun saya";
  return (
    <Link href="/akun/pengaturan" className="text-ink flex items-center gap-2 text-sm font-medium">
      <span className="bg-brand-subtle text-primary grid size-9 place-items-center rounded-full font-semibold">
        {initials(name)}
      </span>
      {name}
      <CaretDown size={16} aria-hidden />
    </Link>
  );
}

/** Bell with the Figma unread dot only when NTF-01 reports unread items (polled every 60 s, §5). */
function Bell() {
  const { data } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: () =>
      apiGet<{ unreadCount: number }>("/notifications", { unreadOnly: "true", pageSize: "1" }),
    refetchInterval: 60_000,
  });
  const unread = data?.unreadCount ?? 0;
  return (
    <button
      type="button"
      aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
      className="rounded-full"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Figma bell (with/without unread dot) */}
      <img
        src={unread ? "/images/icon-notifications.svg" : "/images/icon-notifications-none.svg"}
        alt=""
        width={40}
        height={40}
      />
    </button>
  );
}

// Figma "Navbar" role variants, driven by the signed-in user (ME-01).
export function HeaderAccount({ reminder }: { reminder?: string }) {
  const pathname = usePathname();
  const { data: me, isPending } = useMe();

  if (isPending) return <div className="h-10" aria-hidden />;

  if (!me) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/pemilik/listing" className={buttonVariants({ variant: "ghost" })}>
          Untuk pemilik kos
        </Link>
        <Link href={signInHref(pathname)} className={buttonVariants({ variant: "outline" })}>
          Masuk
        </Link>
        <Link href={signInHref(pathname, "daftar")} className={buttonVariants()}>
          Daftar
        </Link>
      </div>
    );
  }

  if (!me.roleChosen) {
    return (
      <div className="flex items-center gap-3">
        <Link href={signInHref(pathname, "peran")} className={buttonVariants()}>
          Pilih peran dulu
        </Link>
        <Avatar me={me} />
      </div>
    );
  }

  if (me.role !== "tenant") {
    const console =
      me.role === "owner"
        ? { href: "/pemilik/listing", label: "Konsol pemilik" }
        : { href: "/admin/moderasi", label: "Konsol admin" };
    return (
      <div className="flex items-center gap-3">
        <Link href={console.href} className={buttonVariants({ variant: "ghost" })}>
          <SquaresFour aria-hidden />
          {console.label}
        </Link>
        <Bell />
        <Avatar me={me} />
      </div>
    );
  }

  return <TenantNav reminder={reminder} me={me} />;
}

/** Figma "Show reminder": the next confirmed viewing (VW-03), e.g. "Viewing Selasa 10.00". */
function useNextViewingReminder(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ["viewings", "mine", "upcoming", "reminder"],
    queryFn: () =>
      apiGet<Paginated<Viewing>>("/viewings/mine", { when: "upcoming", pageSize: "10" }),
    enabled,
    staleTime: 60_000,
  });
  const next = data?.data.find((v) => v.status === "confirmed");
  return next ? `Viewing ${dayTimeLabel(next.start).replace(",", "")}` : undefined;
}

function TenantNav({ me, reminder: override }: { me: Me; reminder?: string }) {
  const live = useNextViewingReminder(!override);
  const reminder = override ?? live;
  return (
    <div className="flex items-center gap-3">
      {reminder && (
        <Link
          href="/akun/viewing"
          className="bg-sogan-subtle text-sogan-text flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
        >
          <Calendar size={16} className="text-sogan" aria-hidden />
          {reminder}
        </Link>
      )}
      <Link href="/akun/tersimpan" className={buttonVariants({ variant: "ghost" })}>
        <Heart aria-hidden />
        Tersimpan
      </Link>
      <Bell />
      <Avatar me={me} />
    </div>
  );
}
