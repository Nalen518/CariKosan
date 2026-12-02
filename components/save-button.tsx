"use client";

import { Heart } from "@phosphor-icons/react";
import { useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useMe } from "@/components/header-account";
import { apiGet, apiSend } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import type { ListingCard } from "@/lib/contracts/listings";
import { signInHref } from "@/lib/safe-next";

const noopSubscribe = () => () => {};
/**
 * False on the server and while hydrating, true afterwards. Cards inside a <Suspense> boundary
 * hydrate after the page has already fetched ME-01 / FAV-01, so rendering from that cached data
 * straight away would not match the server HTML (React #418). The first render must equal the
 * server's; the real state follows right after.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** FAV-01 ids of the signed-in tenant (one shared query for every save button on the page). */
export function useFavoriteIds(enabled: boolean) {
  return useQuery({
    queryKey: ["favorites", "ids"],
    queryFn: async () =>
      new Set(
        (await apiGet<Paginated<ListingCard>>("/favorites", { pageSize: "50" })).data.map(
          (c) => c.id,
        ),
      ),
    enabled,
    staleTime: 60_000,
  });
}

/**
 * FR-FAV-01 save / unsave (FAV-02 PUT, FAV-03 DELETE). Guests are sent to sign-in; owners and admins
 * don't see it (favorites are tenant-only).
 */
export function SaveButton({
  listingId,
  name,
  variant = "icon",
  className,
  onRemoved,
}: {
  listingId: string;
  name: string;
  variant?: "icon" | "button";
  className?: string;
  /** Called after an unsave (e.g. to refresh the saved list). */
  onRemoved?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const { data: meData } = useMe();
  const me = hydrated ? meData : undefined;
  const isTenant = me?.role === "tenant" && me.roleChosen;
  const { data: ids } = useFavoriteIds(Boolean(isTenant));
  const saved = (hydrated && ids?.has(listingId)) ?? false;

  const toggle = useMutation({
    mutationFn: () => apiSend<void>(saved ? "DELETE" : "PUT", `/favorites/${listingId}`),
    onMutate: () => {
      const next = new Set(ids);
      if (saved) next.delete(listingId);
      else next.add(listingId);
      queryClient.setQueryData(["favorites", "ids"], next);
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ["favorites", "ids"] }),
    onSuccess: () => {
      if (saved) onRemoved?.();
    },
  });

  if (me && !isTenant) return null;

  const onClick = () => {
    if (!me) return router.push(signInHref(pathname));
    toggle.mutate();
  };
  const label = saved ? `Hapus ${name} dari tersimpan` : `Simpan ${name}`;

  if (variant === "button") {
    return (
      <button type="button" onClick={onClick} aria-pressed={saved} className={className}>
        <Heart
          weight={saved ? "fill" : "regular"}
          className={saved ? "text-primary" : ""}
          aria-hidden
        />
        {saved ? "Tersimpan" : "Simpan"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={saved}
      className={className}
    >
      <Heart
        size={18}
        weight={saved ? "fill" : "regular"}
        className={saved ? "text-primary" : "text-icon"}
      />
    </button>
  );
}
