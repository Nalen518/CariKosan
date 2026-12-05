"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Calendar, Chat, Check, X } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import { apiSend } from "@/lib/api-client";
import { fullLabel } from "@/lib/format-date";

const outline = buttonVariants({ variant: "outline" });
const ghost = buttonVariants({ variant: "ghost" });

/** VW-06 cancel (two-step, no browser dialog), VW-07 reschedule link, VW-08 answer an owner proposal. */
export function UpcomingActions({
  viewingId,
  listingId,
  status,
  proposal,
}: {
  viewingId: string;
  listingId: string;
  status: "requested" | "confirmed";
  /** Owner's pending proposal the tenant can answer; a tenant proposal just waits. */
  proposal: { proposedBy: "tenant" | "owner"; start: string } | null;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch {
      setError("Belum berhasil. Coba lagi.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (proposal?.proposedBy === "owner") {
    return (
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="text-ink-soft max-w-[240px] text-xs sm:text-right">
          Pemilik usul ganti ke <strong className="text-ink">{fullLabel(proposal.start)}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => apiSend("PATCH", `/viewings/${viewingId}/reschedule`, { accept: true }))
            }
            className={buttonVariants()}
          >
            <Check aria-hidden />
            Terima
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => apiSend("PATCH", `/viewings/${viewingId}/reschedule`, { accept: false }))
            }
            className={ghost}
          >
            <X aria-hidden />
            Tolak
          </button>
        </div>
        {error && <p className="text-sogan text-xs">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {proposal?.proposedBy === "tenant" ? (
        <p className="text-ink-soft max-w-[240px] text-xs sm:text-right">
          Kamu usul ganti ke {fullLabel(proposal.start)}. Nunggu jawaban pemilik.
        </p>
      ) : (
        <Link href={`/kos/${listingId}/viewing?atur=${viewingId}`} className={outline}>
          <Calendar aria-hidden />
          Atur ulang
        </Link>
      )}
      {status === "confirmed" && (
        <Link href={`/kos/${listingId}/tanya`} className={ghost}>
          <Chat aria-hidden />
          Chat pemilik
        </Link>
      )}
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-ink-soft text-xs">Yakin batal?</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => apiSend("PATCH", `/viewings/${viewingId}/cancel`, {}))}
            className={buttonVariants({ variant: "destructive", size: "sm" })}
          >
            Ya, batalkan
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={ghost}>
            Nggak jadi
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={ghost}>
          Batalkan
        </button>
      )}
      {error && <p className="text-sogan text-xs">{error}</p>}
    </div>
  );
}
