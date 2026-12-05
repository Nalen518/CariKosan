"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CaretRight, Check, Info, Warning, X } from "@phosphor-icons/react";
import { Pills } from "@/components/admin-client";
import { PageTitle } from "@/components/admin-parts";
import { Alert } from "@/components/alert";
import { StatusBadge } from "@/components/status-badge";
import { apiGet } from "@/lib/api-client";
import type { Paginated } from "@/lib/contracts/common";
import type { AdminVerificationItem } from "@/lib/contracts/verification";
import { dateLabel, timeLabel } from "@/lib/format-date";
import { initials } from "@/lib/listing-labels";

// Admin: Owner Verification Queue (no Figma; Nalen's design from the SRD, 2 Dec 2026).
// FR-VER-02/03 (manual review, never rejected by OCR alone), FR-MOD-01/05 (oldest first). API ADM-03.
// No NIK/name/DOB here: KTP data is only shown on the review page (ADM-04).

type Status = AdminVerificationItem["status"];
const OCR: Record<string, React.ReactNode> = {
  ok: (
    <StatusBadge tone="success" icon={Check}>
      Terbaca
    </StatusBadge>
  ),
  low_confidence: (
    <StatusBadge tone="pending" icon={Info}>
      Keyakinan rendah
    </StatusBadge>
  ),
  failed: (
    <StatusBadge tone="neutral" icon={Warning}>
      Gagal dibaca
    </StatusBadge>
  ),
};
const DECIDED: Record<Exclude<Status, "pending_review">, React.ReactNode> = {
  approved: (
    <StatusBadge tone="success" icon={Check}>
      Disetujui
    </StatusBadge>
  ),
  rejected: (
    <StatusBadge tone="danger" icon={X}>
      Ditolak
    </StatusBadge>
  ),
};

export function VerificationList() {
  const [status, setStatus] = useState<Status>("pending_review");
  const list = useQuery({
    queryKey: ["admin", "verifications", status],
    queryFn: () =>
      apiGet<Paginated<AdminVerificationItem>>("/admin/verifications", { status, pageSize: "50" }),
  });
  const pending = useQuery({
    queryKey: ["admin", "verifications", "pending-count"],
    queryFn: async () =>
      (
        await apiGet<Paginated<AdminVerificationItem>>("/admin/verifications", {
          status: "pending_review",
          pageSize: "1",
        })
      ).total,
  });
  const items = list.data?.data ?? [];
  const waiting = pending.data ?? 0;

  return (
    <>
      <PageTitle
        title="Verifikasi pemilik"
        sub={
          waiting
            ? `${waiting} KTP menunggu ditinjau. Yang paling lama masuk ada di atas.`
            : "Nggak ada KTP yang menunggu ditinjau."
        }
      />
      <Pills
        items={[
          { value: "pending_review", label: `Menunggu (${waiting})` },
          { value: "approved", label: "Disetujui" },
          { value: "rejected", label: "Ditolak" },
        ]}
        value={status}
        onChange={setStatus}
      />
      <div className="bg-background overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead className="bg-cream text-muted-foreground text-xs">
            <tr>
              {[
                "Pemilik",
                "Masuk",
                status === "pending_review" ? "Hasil OCR" : "Keputusan",
                "",
              ].map((h, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-medium">
                  {h || <span className="sr-only">Aksi</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&>tr]:border-t">
            {items.map((v) => {
              const name = v.owner.displayName ?? "Pemilik";
              return (
                <tr key={v.id} className="hover:bg-cream">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <span className="bg-muted text-ink-soft grid size-9 place-items-center rounded-full text-xs">
                        {initials(name)}
                      </span>
                      <span className="text-ink font-semibold">{name}</span>
                    </span>
                  </td>
                  <td className="text-ink-soft px-4">
                    {dateLabel(v.submittedAt)}, {timeLabel(v.submittedAt)}
                  </td>
                  <td className="px-4">
                    {v.status === "pending_review"
                      ? v.ocrStatus
                        ? OCR[v.ocrStatus]
                        : "–"
                      : DECIDED[v.status]}
                  </td>
                  <td className="px-4 text-right">
                    <Link
                      href={`/admin/verifikasi/${v.id}`}
                      className="text-primary inline-flex items-center gap-1 font-semibold hover:underline"
                    >
                      {v.status === "pending_review" ? "Tinjau" : "Lihat"}
                      <span className="sr-only"> {name}</span>
                      <CaretRight size={14} aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
            {!list.isPending && !items.length && (
              <tr>
                <td colSpan={4} className="text-ink-soft px-4 py-6">
                  Nggak ada di sini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Alert tone="info" title="OCR hanya membantu">
        KTP yang gagal dibaca atau keyakinannya rendah tetap masuk antrean untuk dicek manual.
        Pemilik tidak pernah ditolak hanya karena OCR. Foto dan data KTP dihapus begitu Anda
        memutuskan.
      </Alert>
    </>
  );
}
