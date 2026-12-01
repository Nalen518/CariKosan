"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PaperPlaneRight } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { StarInput } from "@/components/star-input";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiPost } from "@/lib/api-client";
import { createReviewSchema } from "@/lib/contracts/reviews";

const MESSAGES: Record<string, string> = {
  ALREADY_REVIEWED: "Kamu sudah pernah nulis ulasan untuk kos ini.",
  NOT_ELIGIBLE: "Ulasan cuma bisa ditulis setelah viewing kamu di kos ini selesai.",
  ACCOUNT_RESTRICTED: "Akunmu sedang dibatasi, jadi belum bisa nulis ulasan.",
};

// REV-02 (FR-REV-01): 1–5 stars + 20–2000 chars, sent once per click (Idempotency-Key §1.8).
export function ReviewForm({ listingId, viewingId }: { listingId: string; viewingId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [key] = useState(() => crypto.randomUUID());

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = createReviewSchema.safeParse({
      rating: Number(form.get("rating")),
      text: String(form.get("text") ?? ""),
      viewingId,
    });
    if (!input.success) {
      setError("Pilih bintang dan tulis minimal 20 karakter.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPost(`/listings/${listingId}/reviews`, input.data, { "Idempotency-Key": key });
      router.push("/akun/ulasan");
      router.refresh();
    } catch (err) {
      const code = err instanceof ApiProblem ? err.problem.code : "";
      setError(MESSAGES[code] ?? "Ulasan belum terkirim. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <StarInput legend="Secara keseluruhan gimana?" name="rating" />
      <div className="flex flex-col gap-2">
        <label htmlFor="text" className="text-ink font-semibold">
          Ceritain pengalamanmu
        </label>
        <textarea
          id="text"
          name="text"
          required
          minLength={20}
          maxLength={2000}
          aria-describedby="text-help"
          placeholder="Kamarnya bersih dan sesuai foto. Parkiran agak sempit kalau malam, tapi aman karena ada gerbang."
          className="border-border-strong text-ink placeholder:text-muted-foreground focus:border-ring h-[140px] resize-none rounded-md border px-4 py-3.5 text-sm outline-none"
        />
        <p id="text-help" className="text-muted-foreground text-xs">
          20 sampai 2.000 karakter. Jangan tulis nomor HP atau nama lengkap orang lain.
        </p>
      </div>
      {error && (
        <Alert tone="warning" title="Belum berhasil" role="alert">
          {error}
        </Alert>
      )}
      <div className="flex justify-end">
        <button type="submit" disabled={busy} className={buttonVariants({ size: "lg" })}>
          <PaperPlaneRight aria-hidden />
          {busy ? "Mengirim…" : "Kirim ulasan"}
        </button>
      </div>
    </form>
  );
}
