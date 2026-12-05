"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CaretLeft, CaretRight, LockKey } from "@phosphor-icons/react";
import { Pills } from "@/components/admin-client";
import { PageTitle } from "@/components/admin-parts";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api-client";
import type { AuditEntry } from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import { addDaysYmd, dateLabel, timeLabel, wibDate } from "@/lib/format-date";

// Admin: Audit Log (no Figma; Nalen's design from the SRD, 2 Dec 2026). FR-MOD-04: every admin
// decision and every view of KTP data, append-only. API ADM-12, read-only. The entry carries only
// ids (no actor or target names), so those columns show the type plus a short id.

const TARGETS = [
  { value: "all", label: "Semua" },
  { value: "listing", label: "Listing" },
  { value: "owner_verification", label: "Verifikasi" },
  { value: "report", label: "Laporan" },
  { value: "user", label: "Pengguna" },
  { value: "ai_query_log", label: "Log AI" },
] as const;
type Target = (typeof TARGETS)[number]["value"];
const TARGET_LABEL: Record<string, string> = Object.fromEntries(
  TARGETS.filter((t) => t.value !== "all").map((t) => [t.value, t.label]),
);
const ACTION_LABEL: Record<string, string> = {
  "listing.approved": "Menyetujui listing",
  "listing.rejected": "Menolak listing",
  "listing.deactivated": "Menurunkan listing",
  "verification.viewed": "Melihat data KTP",
  "verification.approved": "Menyetujui verifikasi",
  "verification.rejected": "Menolak verifikasi",
  "report.resolved": "Menyelesaikan laporan",
  "user.warned": "Memperingatkan akun",
  "user.restricted": "Membatasi akun",
  "user.suspended": "Menangguhkan akun",
  "user.restored": "Memulihkan akun",
  "account.deleted": "Akun dihapus",
  "user.admin_created": "Membuat akun admin",
  "ai_log.dismiss": "Mengabaikan log AI",
  "ai_log.warn": "Memperingatkan dari log AI",
  "ai_log.restrict": "Membatasi dari log AI",
  "ai_log.escalate": "Mengeskalasi log AI",
};
const PAGE_SIZE = 50;
const field =
  "border-border-strong bg-background text-ink focus:border-ring h-10 rounded-md border px-3 text-sm outline-none";

export function AuditLog() {
  const today = wibDate(new Date());
  const [from, setFrom] = useState(addDaysYmd(today, -29));
  const [to, setTo] = useState(today);
  const [target, setTarget] = useState<Target>("all");
  const [page, setPage] = useState(1);

  const list = useQuery({
    queryKey: ["admin", "audit", from, to, target, page],
    queryFn: () =>
      apiGet<Paginated<AuditEntry>>("/admin/audit-log", {
        from,
        to,
        ...(target !== "all" && { targetType: target }),
        page: String(page),
        pageSize: String(PAGE_SIZE),
      }),
    placeholderData: keepPreviousData,
  });
  const items = list.data?.data ?? [];
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <PageTitle
        title="Audit log"
        sub="Semua keputusan admin dan setiap kali data KTP dilihat. Terbaru di atas."
      />
      <div className="flex flex-wrap items-end gap-3">
        <Pills
          items={[...TARGETS]}
          value={target}
          onChange={(v) => {
            setTarget(v);
            setPage(1);
          }}
        />
        <div className="ml-auto flex items-end gap-2">
          <label className="text-ink-soft flex flex-col gap-1 text-xs">
            Dari
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                if (e.target.value) {
                  setFrom(e.target.value);
                  setPage(1);
                }
              }}
              className={field}
            />
          </label>
          <label className="text-ink-soft flex flex-col gap-1 text-xs">
            Sampai
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                if (e.target.value) {
                  setTo(e.target.value);
                  setPage(1);
                }
              }}
              className={field}
            />
          </label>
        </div>
      </div>
      <div className="bg-background overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead className="bg-cream text-muted-foreground text-xs">
            <tr>
              {["Waktu", "Admin", "Tindakan", "Target", "Alasan"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&>tr]:border-t">
            {items.map((e) => (
              <tr key={e.id}>
                <td className="text-ink-soft whitespace-nowrap">
                  {dateLabel(e.at)}, {timeLabel(e.at)}
                </td>
                <td className="text-ink-soft font-mono text-xs">
                  {e.actorId ? e.actorId.slice(0, 8) : "Sistem"}
                </td>
                <td className="text-ink font-semibold">{ACTION_LABEL[e.action] ?? e.action}</td>
                <td className="text-ink-soft">
                  {TARGET_LABEL[e.targetType] ?? e.targetType} ·{" "}
                  <span className="font-mono text-xs">#{e.targetId.slice(0, 8)}</span>
                </td>
                <td className="text-ink-soft">{e.reason ?? "—"}</td>
              </tr>
            ))}
            {!list.isPending && !items.length && (
              <tr>
                <td colSpan={5} className="text-ink-soft">
                  Nggak ada catatan di rentang ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        <LockKey size={16} aria-hidden />
        Catatan audit hanya bisa dibaca. Tidak bisa diubah atau dihapus, termasuk oleh admin.
      </p>
      {pages > 1 && (
        <nav aria-label="Halaman" className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className={buttonVariants({ variant: "ghost" })}
          >
            <CaretLeft aria-hidden />
            Sebelumnya
          </button>
          <span className="text-ink-soft text-sm">
            {page} / {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
            className={buttonVariants({ variant: "ghost" })}
          >
            Berikutnya
            <CaretRight aria-hidden />
          </button>
        </nav>
      )}
    </>
  );
}
