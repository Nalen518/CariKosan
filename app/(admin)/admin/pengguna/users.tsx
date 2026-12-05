"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Info,
  LockKey,
  MagnifyingGlass,
  ShieldCheck,
  ShieldWarning,
  User,
  X,
} from "@phosphor-icons/react";
import { Note, Pills } from "@/components/admin-client";
import { PageTitle, panel } from "@/components/admin-parts";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiSend } from "@/lib/api-client";
import type { AdminUser, AuditEntry, UserStatusAction } from "@/lib/contracts/admin";
import type { Paginated } from "@/lib/contracts/common";
import { dateLabel } from "@/lib/format-date";
import { initials } from "@/lib/listing-labels";

// Figma 31 Admin Users. FR-MOD-03 (warn/restrict/suspend/restore with reason, D-2). API ADM-10, ADM-11,
// ADM-12 (action history: the latest user actions, filtered to this user).

const STATUS: Record<AdminUser["status"], React.ReactNode> = {
  active: (
    <StatusBadge tone="success" icon={Check}>
      Aktif
    </StatusBadge>
  ),
  warned: (
    <StatusBadge tone="pending" icon={Info}>
      Diperingatkan
    </StatusBadge>
  ),
  restricted: (
    <StatusBadge tone="danger" icon={X}>
      Dibatasi
    </StatusBadge>
  ),
  suspended: (
    <StatusBadge tone="neutral" icon={User}>
      Ditangguhkan
    </StatusBadge>
  ),
};
const ROLE = { tenant: "Penyewa", owner: "Pemilik", admin: "Admin" } as const;
const ACTION_LABEL: Record<string, string> = {
  "user.warned": "diperingatkan",
  "user.restricted": "dibatasi",
  "user.suspended": "ditangguhkan",
  "user.restored": "dipulihkan",
};

type Filter = "all" | "owner" | "tenant" | "attention";

export function Users() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["admin", "users", filter, q],
    queryFn: async () => {
      const base = { ...(q.trim() && { q: q.trim() }), pageSize: "50" };
      if (filter === "attention") {
        // "Perlu perhatian" = any non-active status (ADM-10 takes one status at a time).
        const pages = await Promise.all(
          (["warned", "restricted", "suspended"] as const).map((status) =>
            apiGet<Paginated<AdminUser>>("/admin/users", { ...base, status }),
          ),
        );
        return pages.flatMap((p) => p.data);
      }
      return (
        await apiGet<Paginated<AdminUser>>("/admin/users", {
          ...base,
          ...(filter !== "all" && { role: filter }),
        })
      ).data;
    },
    placeholderData: keepPreviousData,
  });
  const totals = useQuery({
    queryKey: ["admin", "users", "totals"],
    queryFn: async () => {
      const t = (query: Record<string, string>) =>
        apiGet<Paginated<AdminUser>>("/admin/users", { ...query, pageSize: "1" }).then(
          (p) => p.total,
        );
      const [tenants, owners, warned, restricted, suspended] = await Promise.all([
        t({ role: "tenant" }),
        t({ role: "owner" }),
        t({ status: "warned" }),
        t({ status: "restricted" }),
        t({ status: "suspended" }),
      ]);
      return { tenants, owners, attention: warned + restricted + suspended };
    },
  });

  const users = list.data ?? [];
  const current = users.find((u) => u.id === selectedId) ?? users[0] ?? null;
  const t = totals.data;

  return (
    <>
      <PageTitle
        title="Pengguna"
        sub={
          t
            ? `${t.tenants} penyewa, ${t.owners} pemilik. ${t.attention} akun perlu perhatian.`
            : "Memuat…"
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="border-border-strong bg-background focus-within:border-ring flex h-10 w-full items-center gap-2 rounded-md border px-3 sm:w-[260px]">
          <MagnifyingGlass size={18} className="text-icon" aria-hidden />
          <input
            type="search"
            aria-label="Cari nama atau email"
            placeholder="Cari nama atau email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-w-0 flex-1 text-sm outline-none"
          />
        </label>
        <Pills
          items={[
            { value: "all", label: "Semua" },
            { value: "owner", label: "Pemilik" },
            { value: "tenant", label: "Penyewa" },
            { value: "attention", label: `Perlu perhatian (${t?.attention ?? 0})` },
          ]}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setSelectedId(null);
          }}
        />
      </div>
      <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-start">
        <div className="bg-background min-w-0 flex-1 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-cream text-muted-foreground text-xs">
              <tr>
                {["Pengguna", "Peran", "Status"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              {users.map((u) => {
                const on = current?.id === u.id;
                return (
                  <tr
                    key={u.id}
                    className={`cursor-pointer ${on ? "bg-cream" : "hover:bg-muted/50"}`}
                    onClick={() => setSelectedId(u.id)}
                  >
                    <td
                      className={`border-l-[3px] px-4 py-3 ${on ? "border-l-primary" : "border-l-transparent"}`}
                    >
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSelectedId(u.id)}
                        className="flex items-center gap-3 text-left"
                      >
                        <span className="bg-muted text-ink-soft grid size-9 place-items-center rounded-full text-xs">
                          {initials(u.displayName ?? "?")}
                        </span>
                        <span className="flex flex-col">
                          <span className="text-ink font-semibold">
                            {u.displayName ?? "Tanpa nama"}
                          </span>
                          <span className="text-muted-foreground text-xs">{u.email}</span>
                        </span>
                      </button>
                    </td>
                    <td className="text-ink-soft px-4">{ROLE[u.role]}</td>
                    <td className="px-4">{STATUS[u.status]}</td>
                  </tr>
                );
              })}
              {!list.isPending && !users.length && (
                <tr>
                  <td colSpan={3} className="text-ink-soft px-4 py-6">
                    Nggak ada pengguna yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {current && (
          <Detail
            key={current.id}
            u={current}
            onDone={() => void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })}
          />
        )}
      </div>
    </>
  );
}

function Detail({ u, onDone }: { u: AdminUser; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useQuery({
    queryKey: ["admin", "audit", "user", u.id],
    queryFn: async () =>
      (
        await apiGet<Paginated<AuditEntry>>("/admin/audit-log", {
          targetType: "user",
          pageSize: "50",
        })
      ).data.filter((e) => e.targetId === u.id),
  });

  async function act(action: UserStatusAction["action"]) {
    if (!reason.trim()) return setError("Tulis alasannya dulu.");
    setBusy(true);
    setError(null);
    try {
      await apiSend("PATCH", `/admin/users/${u.id}/status`, { action, reason: reason.trim() });
      setReason("");
      onDone();
      void history.refetch();
    } catch (err) {
      setError(
        err instanceof ApiProblem && err.problem.code === "INVALID_STATE"
          ? "Status akun ini nggak bisa diubah dengan tindakan itu."
          : err instanceof ApiProblem && err.problem.status === 403
            ? "Akun admin nggak bisa diubah dari sini."
            : "Belum berhasil. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  const isAdmin = u.role === "admin";
  return (
    <section className={`${panel} w-full lg:w-[400px]`}>
      <div className="flex items-center gap-3">
        <span className="bg-muted text-ink-soft grid size-12 place-items-center rounded-full text-sm">
          {initials(u.displayName ?? "?")}
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-ink text-xl leading-7 font-semibold">
            {u.displayName ?? "Tanpa nama"}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {u.role === "owner" &&
              (u.verified ? (
                <StatusBadge tone="success" icon={ShieldCheck}>
                  Terverifikasi
                </StatusBadge>
              ) : (
                <StatusBadge tone="neutral" icon={ShieldWarning}>
                  Belum diverifikasi
                </StatusBadge>
              ))}
            {STATUS[u.status]}
          </div>
        </div>
      </div>
      <dl className="flex flex-col gap-3 border-b pb-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-soft">Peran</dt>
          <dd className="text-ink font-semibold">
            {ROLE[u.role]}
            {u.roleChosen ? "" : " (belum pilih)"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-soft">Bergabung</dt>
          <dd className="text-ink font-semibold">{dateLabel(u.createdAt)}</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-ink text-sm font-semibold">Riwayat tindakan</h3>
        {history.data?.length ? (
          history.data.map((e) => (
            <p key={e.id} className="text-muted-foreground text-xs">
              {dateLabel(e.at)}, {ACTION_LABEL[e.action] ?? e.action}
              {e.reason && `: ${e.reason}`}
            </p>
          ))
        ) : (
          <p className="text-muted-foreground text-xs">
            {history.isPending ? "Memuat…" : "Belum ada."}
          </p>
        )}
      </div>
      {isAdmin ? (
        <p className="text-ink-soft text-sm">Akun admin nggak bisa diubah dari sini.</p>
      ) : (
        <>
          <Note
            id="user-reason"
            label="Alasan (wajib)"
            placeholder="Misal: harga menyesatkan, 3 pelapor"
            value={reason}
            onChange={setReason}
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
              onClick={() => act("warn")}
              className={buttonVariants({ variant: "outline" })}
            >
              Peringatkan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act("restrict")}
              className={buttonVariants({ variant: "outline" })}
            >
              Batasi
            </button>
            <button
              type="button"
              disabled={busy || u.status === "active"}
              onClick={() => act("restore")}
              className={buttonVariants({ variant: "outline" })}
            >
              Pulihkan
            </button>
            <button
              type="button"
              disabled={busy || u.status === "suspended"}
              onClick={() => act("suspend")}
              className={buttonVariants({ variant: "destructive" })}
            >
              <LockKey aria-hidden />
              Tangguhkan akun
            </button>
          </div>
        </>
      )}
    </section>
  );
}
