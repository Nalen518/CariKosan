"use client";

import { SignOut } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Logout is a Supabase Auth call, not an API endpoint (API_Contract.md §1.3). */
export function SignOutButton({
  className,
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label={iconOnly ? "Keluar" : undefined}
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        await createClient().auth.signOut();
        queryClient.clear(); // drop the signed-in user's cached data (ME-01 etc.)
        router.replace("/");
        router.refresh();
      }}
    >
      <SignOut size={iconOnly ? 20 : undefined} aria-hidden={!iconOnly || undefined} />
      {!iconOnly && "Keluar"}
    </button>
  );
}
