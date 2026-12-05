"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ShieldCheck, ShieldWarning, X } from "@phosphor-icons/react";
import { Note, ageLabel } from "@/components/admin-client";
import { PageTitle, panel, row } from "@/components/admin-parts";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { apiGet, apiSend } from "@/lib/api-client";
import type { AdminListing } from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import { FACILITY_LABELS, GENDER_LABELS } from "@/lib/listing-labels";
import { feeLabel, rupiah } from "@/lib/pricing";

// Figma 28 Admin Moderation. FR-MOD-02 (approve/reject, note required to reject), FR-MOD-05 (oldest
// first, count). API ADM-01, ADM-02.

const GUESTS = {
  none: "tamu nggak boleh menginap",
  same_gender_only: "tamu sesama jenis",
  any: "tamu boleh menginap",
};

export function ModerationQueue() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const queue = useQuery({
    queryKey: ["admin", "listings"],
    queryFn: () => apiGet<Paginated<AdminListing>>("/admin/listings/pending", { pageSize: "50" }),
  });
  const items = queue.data?.data ?? [];
  const current = items.find((l) => l.id === selectedId) ?? items[0] ?? null;

  return (
    <>
      <PageTitle
        title="Moderasi listing"
        sub={
          queue.isPending
            ? "Memuat antrean…"
            : `${queue.data?.total ?? 0} listing menunggu, yang paling lama di atas.`
        }
      />
      {!queue.isPending && !items.length ? (
        <p className="bg-background text-ink-soft rounded-lg border p-6 text-sm">
          Antrean kosong. Semua listing sudah dicek.
        </p>
      ) : (
        <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-start">
          <ul className="bg-background min-w-0 flex-1 overflow-hidden rounded-lg border">
            {items.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-current={current?.id === l.id ? "true" : undefined}
                  onClick={() => setSelectedId(l.id)}
                  className={row}
                >
                  <span className="bg-placeholder h-11 w-14 shrink-0 overflow-hidden rounded-[8px]">
                    {l.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                      <img src={l.photos[0].url} alt="" className="size-full object-cover" />
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-ink text-sm font-semibold">
                      {[l.kosName, l.title].filter(Boolean).join(", ")}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {l.owner.displayName ?? "Pemilik"}
                      {l.submittedAt && `, ${ageLabel(l.submittedAt, now)}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <Review
              key={current.id}
              l={current}
              onDone={() => {
                setSelectedId(null);
                void queryClient.invalidateQueries({ queryKey: ["admin", "listings"] });
                void queryClient.invalidateQueries({ queryKey: ["console-count"] });
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

function Review({ l, onDone }: { l: AdminListing; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = l.price;

  async function decide(decision: "approve" | "reject") {
    if (decision === "reject" && !note.trim()) {
      setError("Tulis alasan penolakan dulu. Pemilik akan melihatnya.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiSend("PATCH", `/admin/listings/${l.id}/moderation`, {
        decision,
        ...(note.trim() && { note: note.trim() }),
      });
      onDone();
    } catch {
      setError("Belum berhasil. Mungkin listing ini sudah diproses admin lain.");
      setBusy(false);
    }
  }

  return (
    <section className={`${panel} w-full lg:w-[440px]`}>
      <h2 className="text-ink text-xl leading-7 font-semibold">{l.kosName ?? "Tanpa nama"}</h2>
      <p className="text-ink-soft text-sm">{l.title}</p>
      <p className="text-ink-soft flex items-center gap-2 text-sm">
        {l.owner.displayName ?? "Pemilik"}
        {l.owner.verified ? (
          <StatusBadge tone="success" icon={ShieldCheck}>
            Terverifikasi
          </StatusBadge>
        ) : (
          <StatusBadge tone="neutral" icon={ShieldWarning}>
            Belum diverifikasi
          </StatusBadge>
        )}
      </p>
      <div className="grid grid-cols-3 gap-2" aria-label="Foto listing">
        {l.photos.map((ph) => (
          <a key={ph.id} href={ph.url} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL */}
            <img
              src={ph.url}
              alt=""
              className="bg-placeholder h-20 w-full rounded-md object-cover"
            />
          </a>
        ))}
      </div>
      {p && (
        <dl className="flex flex-col gap-2 text-sm">
          {(
            [
              ["Sewa kamar", rupiah(p.rent)],
              ["Listrik", feeLabel(p.electricity)],
              ["Air", feeLabel(p.water)],
              ["WiFi", feeLabel(p.wifi)],
              ["Kebersihan", feeLabel(p.cleaning)],
              ["Deposit", rupiah(p.deposit)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <dt className="text-ink-soft">{label}</dt>
              <dd className="text-ink">{value}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t pt-2 font-semibold">
            <dt className="text-ink">Total all-in</dt>
            <dd className="text-primary">{rupiah(p.monthlyTotal)}</dd>
          </div>
        </dl>
      )}
      <p className="text-ink-soft text-sm">
        {[
          l.gender && GENDER_LABELS[l.gender].replace("Kos ", ""),
          l.area,
          l.facilities.map((f) => FACILITY_LABELS[f]).join(", "),
          l.rules &&
            [
              l.rules.curfew ? `jam malam ${l.rules.curfew.replace(":", ".")}` : "bebas jam malam",
              l.rules.cookingAllowed ? "boleh masak" : "nggak boleh masak",
              GUESTS[l.rules.guestPolicy],
            ].join(", "),
        ]
          .filter(Boolean)
          .join(". ")}
      </p>
      {l.description && <p className="text-ink-soft line-clamp-4 text-sm">{l.description}</p>}
      <Note
        id="moderation-note"
        label="Alasan (wajib kalau ditolak)"
        placeholder="Misal: foto kamar kurang jelas"
        value={note}
        onChange={setNote}
      />
      {error && (
        <p role="alert" className="text-sogan text-xs">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => decide("reject")}
          className={buttonVariants({ variant: "destructive" })}
        >
          <X aria-hidden />
          Tolak
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => decide("approve")}
          className={`${buttonVariants()} flex-1`}
        >
          <Check aria-hidden />
          Setujui
        </button>
      </div>
    </section>
  );
}
