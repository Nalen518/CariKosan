"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { apiSend } from "@/lib/api-client";

/** OWN-06: active ↔ inactive (FR-OWN-05). Other statuses have no toggle. */
export function StatusToggle({
  listingId,
  status,
  name,
}: {
  listingId: string;
  status: "active" | "inactive";
  name: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const next = status === "active" ? "inactive" : "active";

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await apiSend("PATCH", `/listings/${listingId}/status`, { status: next });
            router.refresh();
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
        className={buttonVariants({ variant: "ghost" })}
      >
        {status === "inactive" ? "Aktifkan" : "Nonaktifkan"}
        <span className="sr-only"> {name}</span>
      </button>
      {error && <span className="text-sogan text-xs">Belum berhasil</span>}
    </div>
  );
}
