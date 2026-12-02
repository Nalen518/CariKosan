"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IdentificationCard, UploadSimple } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiPost } from "@/lib/api-client";
import { KTP_CONSENT_TEXT, KTP_TYPES, MAX_KTP_BYTES } from "@/lib/contracts/verification";
import { createClient } from "@/lib/supabase/client";

/**
 * FR-VER-01: consent + upload. VER-01 gives a signed URL into the private `ktp` bucket (the file
 * never passes through our server, §1.2), VER-02 submits it for OCR + manual review.
 */
export function KtpUpload() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!file) return;
    if (!(file.type in KTP_TYPES) || file.size > MAX_KTP_BYTES) {
      setError("Foto KTP harus JPG atau PNG, maksimal 5 MB.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { path, token } = await apiPost<{ path: string; token: string }>(
        "/verification/ktp/upload-url",
        { contentType: file.type, sizeBytes: file.size },
      );
      const { error: e } = await createClient()
        .storage.from("ktp")
        .uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (e) throw e;
      await apiPost("/verification/ktp", { path, consent: true });
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiProblem && err.problem.code === "INVALID_STATE"
          ? "KTP kamu sudah dikirim dan lagi dicek."
          : "KTP belum terkirim. Coba lagi.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="border-border-strong bg-cream has-focus-visible:ring-ring flex cursor-pointer items-center gap-4 rounded-[12px] border border-dashed p-4 has-focus-visible:ring-2">
        <span className="bg-placeholder grid h-[76px] w-[120px] shrink-0 place-items-center rounded-[8px]">
          <IdentificationCard size={32} className="text-icon" aria-hidden />
        </span>
        <span className="flex flex-1 flex-col gap-1">
          <span className="text-ink text-sm font-semibold">
            {file ? file.name : "Pilih foto KTP"}
          </span>
          <span className="text-ink-soft text-xs">
            JPG atau PNG, maksimal 5 MB, tulisan terbaca jelas.
          </span>
        </span>
        <UploadSimple size={20} className="text-icon" aria-hidden />
        <input
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError(null);
          }}
        />
      </label>
      <label className="text-ink-soft flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="accent-primary mt-0.5 size-5 shrink-0"
        />
        {KTP_CONSENT_TEXT}
      </label>
      {error && (
        <Alert tone="warning" title="Belum berhasil" role="alert">
          {error}
        </Alert>
      )}
      <button
        type="button"
        disabled={!file || !consent || busy}
        onClick={submit}
        className={`${buttonVariants({ size: "lg" })} self-start`}
      >
        {busy ? "Mengirim…" : "Kirim KTP"}
      </button>
    </div>
  );
}
