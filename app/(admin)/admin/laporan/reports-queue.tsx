"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Info, User, X } from "@phosphor-icons/react";
import { Note, Pills, ageLabel } from "@/components/admin-client";
import { PageTitle, panel, row } from "@/components/admin-parts";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { apiGet, apiSend } from "@/lib/api-client";
import type { AdminReport, ReportResolution } from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import { dateLabel } from "@/lib/format-date";

// Figma 29 Admin Reports. FR-RPT-02/03, FR-MOD-05. API ADM-06, ADM-07 (outcome + note, listing and
// owner actions). Reports are grouped per target as in Figma; a decision resolves every open report
// in the group, and the listing/owner action is applied once (on the first report).

const REASONS: Record<AdminReport["reason"], string> = {
  fake_photos: "Foto nggak sesuai",
  misleading_price: "Harga menyesatkan",
  owner_unresponsive: "Pemilik nggak bisa dihubungi",
  other: "Lainnya",
};
const OUTCOMES: Record<NonNullable<AdminReport["outcome"]>, string> = {
  action_taken: "Ditindak",
  no_violation: "Nggak melanggar",
  duplicate: "Duplikat",
};
const TONE = {
  fake_photos: "pending",
  misleading_price: "danger",
  owner_unresponsive: "neutral",
  other: "neutral",
} as const;
const ICON = {
  fake_photos: Info,
  misleading_price: X,
  owner_unresponsive: User,
  other: Info,
} as const;

type Group = { key: string; reports: AdminReport[] };

export function ReportsQueue() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [selected, setSelected] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const list = useQuery({
    queryKey: ["admin", "reports", status],
    queryFn: () => apiGet<Paginated<AdminReport>>("/admin/reports", { status, pageSize: "50" }),
  });
  const openCount = useQuery({
    queryKey: ["admin", "reports", "open-count"],
    queryFn: async () =>
      (await apiGet<Paginated<AdminReport>>("/admin/reports", { status: "open", pageSize: "1" }))
        .total,
  });

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, AdminReport[]>();
    for (const r of list.data?.data ?? []) {
      const key = `${r.targetType}:${r.targetId}`;
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    return [...map].map(([key, reports]) => ({ key, reports }));
  }, [list.data]);
  const current = groups.find((g) => g.key === selected) ?? groups[0] ?? null;

  return (
    <>
      <PageTitle
        title="Laporan listing"
        sub={`${openCount.data ?? 0} laporan baru. Pelapor dikabari setelah laporan ditutup.`}
      />
      <Pills
        items={[
          { value: "open", label: `Baru (${openCount.data ?? 0})` },
          { value: "resolved", label: "Selesai" },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setSelected(null);
        }}
      />
      {!list.isPending && !groups.length ? (
        <p className="bg-background text-ink-soft rounded-lg border p-6 text-sm">
          {status === "open" ? "Nggak ada laporan baru." : "Belum ada laporan yang selesai."}
        </p>
      ) : (
        <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-start">
          <ul className="bg-background min-w-0 flex-1 overflow-hidden rounded-lg border">
            {groups.map((g) => {
              const first = g.reports[0]!;
              const latest = g.reports.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
              const Icon = ICON[first.reason];
              return (
                <li key={g.key}>
                  <button
                    type="button"
                    aria-current={current?.key === g.key ? "true" : undefined}
                    onClick={() => setSelected(g.key)}
                    className={row}
                  >
                    <span className="flex flex-1 flex-col gap-0.5">
                      <span className="text-ink text-sm font-semibold">
                        {first.targetName ?? (first.targetType === "owner" ? "Pemilik" : "Listing")}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {g.reports.length} pelapor, {ageLabel(latest.createdAt, now)}
                      </span>
                    </span>
                    <StatusBadge tone={TONE[first.reason]} icon={Icon}>
                      {REASONS[first.reason]}
                    </StatusBadge>
                  </button>
                </li>
              );
            })}
          </ul>
          {current && (
            <Detail
              key={current.key}
              group={current}
              onDone={() => {
                setSelected(null);
                void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
                void queryClient.invalidateQueries({ queryKey: ["console-count"] });
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

function Detail({ group, onDone }: { group: Group; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = group.reports[0]!;
  const isListing = first.targetType === "listing";
  const open = group.reports.filter((r) => r.status === "open");

  async function resolve(main: ReportResolution) {
    if (!note.trim()) {
      setError("Tulis catatan keputusan dulu.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      for (const [i, r] of open.entries()) {
        await apiSend("PATCH", `/admin/reports/${r.id}/resolution`, {
          ...main,
          note: note.trim(),
          // Apply the listing/owner action once; the rest of the group is closed with the same outcome.
          ...(i > 0 && { listingAction: "none", ownerAction: "none" }),
        });
      }
      onDone();
    } catch {
      setError("Belum berhasil. Sebagian laporan mungkin sudah ditutup; muat ulang.");
      setBusy(false);
    }
  }

  return (
    <section className={`${panel} w-full lg:w-[460px]`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-ink text-xl leading-7 font-semibold">
          {first.targetName ?? (isListing ? "Listing" : "Pemilik")}
        </h2>
        {isListing && (
          <Link
            href={`/kos/${first.targetId}`}
            target="_blank"
            className="text-primary text-sm underline"
          >
            Lihat listing
          </Link>
        )}
      </div>
      <p className="text-ink-soft text-sm">
        {isListing ? "Laporan tentang listing" : "Laporan tentang pemilik"}
      </p>
      <h3 className="text-ink text-sm font-semibold">Isi laporan</h3>
      <ul className="flex flex-col gap-3.5">
        {group.reports.map((r, i) => (
          <li key={r.id} className="bg-cream rounded-md p-3">
            <p className="text-muted-foreground text-xs">
              Pelapor {i + 1}, {dateLabel(r.createdAt)} · {REASONS[r.reason]}
            </p>
            {r.details && <p className="text-ink text-sm">{r.details}</p>}
            {r.status === "resolved" && (
              <p className="text-success mt-1 flex items-center gap-1 text-xs">
                <Check size={14} aria-hidden />
                {r.outcome ? OUTCOMES[r.outcome] : "Selesai"}
                {r.resolutionNote && `: ${r.resolutionNote}`}
              </p>
            )}
          </li>
        ))}
      </ul>
      {open.length > 0 && (
        <>
          <Note
            id="report-note"
            label="Catatan keputusan (wajib)"
            placeholder="Misal: harga terbukti beda, listing diturunkan"
            value={note}
            onChange={setNote}
          />
          {error && (
            <p role="alert" className="text-sogan text-xs">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                resolve({
                  outcome: "action_taken",
                  note,
                  ownerAction: "warn",
                  listingAction: "none",
                })
              }
              className={buttonVariants({ variant: "outline" })}
            >
              Peringatkan pemilik
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                resolve({
                  outcome: "no_violation",
                  note,
                  ownerAction: "none",
                  listingAction: "none",
                })
              }
              className={buttonVariants({ variant: "ghost" })}
            >
              Tutup, nggak melanggar
            </button>
            {isListing ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  resolve({
                    outcome: "action_taken",
                    note,
                    listingAction: "deactivate",
                    ownerAction: "none",
                  })
                }
                className={buttonVariants({ variant: "destructive" })}
              >
                <X aria-hidden />
                Turunkan listing
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => resolve({ outcome: "action_taken", note, ownerAction: "restrict" })}
                className={buttonVariants({ variant: "destructive" })}
              >
                Batasi akun
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
