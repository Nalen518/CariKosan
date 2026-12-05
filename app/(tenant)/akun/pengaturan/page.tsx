import type { Metadata } from "next";
import { Alert } from "@/components/alert";
import { Suspense } from "react";
import { Check, Info } from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import type { MyReport } from "@/lib/contracts/reports";
import { dateLabel } from "@/lib/format-date";
import { adminDb } from "@/lib/server/auth";
import { requirePageCaller } from "@/lib/server/page-auth";
import { getMe } from "@/lib/server/services/me";
import { myReports } from "@/lib/server/services/reports";
import { AccountActions, NotificationSwitches, ProfileForm } from "./settings-forms";
import { PageLoader } from "@/components/page-loader";

// Figma 20 Settings. FR-AUTH-04 (ME-01/02), FR-AUTH-07 download data (ME-04), FR-AUTH-08 delete (ME-05),
// FR-NOTIF-02 email switches, FR-RPT-04 my reports (RPT-02), D-9.
// Follows the SRD over Figma: only the three ME-02 switches, no saved-filter/navbar personalisation, and
// no "AI chats are never saved" claim (FR-AILOG-01 logs every AI request).
// Owners reach it from their console too; "Laporan saya" is tenant-only (RPT-02).
export const metadata: Metadata = { title: "Pengaturan" };

const card = "bg-background flex flex-col gap-4 rounded-lg border p-6";
const title = "text-ink text-xl leading-7 font-semibold";

const REASONS: Record<MyReport["reason"], string> = {
  fake_photos: "Foto nggak sesuai",
  misleading_price: "Harga menyesatkan",
  owner_unresponsive: "Pemilik nggak bisa dihubungi",
  other: "Lainnya",
};
const OUTCOMES: Record<NonNullable<MyReport["outcome"]>, string> = {
  action_taken: "Ditindaklanjuti",
  no_violation: "Nggak ada pelanggaran",
  duplicate: "Sudah pernah dilaporkan",
};

async function Settings() {
  const caller = await requirePageCaller("/akun/pengaturan");
  const isTenant = caller.profile.role === "tenant";
  const [me, reports] = await Promise.all([
    getMe(caller),
    isTenant ? myReports(caller, adminDb(), 1, 20) : null,
  ]);

  return (
    <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-start">
      <div className="flex w-full flex-col gap-6 lg:w-[628px]">
        <ProfileForm me={me} />
        {/* ME-05: admins cannot delete themselves via this endpoint */}
        <AccountActions canDelete={me.role !== "admin"} />
      </div>

      <div className="flex flex-1 flex-col gap-6">
        <NotificationSwitches prefs={me.notificationPrefs} />

        {reports && (
          <section className={card}>
            <h2 className={title}>Laporan saya</h2>
            {reports.data.length === 0 && (
              <p className="text-ink-soft text-sm">Kamu belum pernah melapor.</p>
            )}
            {reports.data.map((r) => (
              <div key={r.id} className="flex items-center gap-3">
                <div className="flex flex-1 flex-col gap-0.5">
                  <p className="text-ink text-sm font-semibold">
                    {r.targetName ?? (r.targetType === "owner" ? "Pemilik kos" : "Listing")}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {REASONS[r.reason]}, {dateLabel(r.createdAt)}
                  </p>
                </div>
                {r.status === "open" ? (
                  <StatusBadge tone="pending" icon={Info}>
                    Sedang ditinjau
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="success" icon={Check}>
                    {r.outcome ? OUTCOMES[r.outcome] : "Selesai"}
                  </StatusBadge>
                )}
              </div>
            ))}
          </section>
        )}

        <Alert tone="info" title="Soal obrolan AI">
          Permintaan ke AI dicatat untuk keamanan, dan nggak dipakai buat melatih model.
        </Alert>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <AccountShell active="/akun/pengaturan">
      <Suspense fallback={<PageLoader label="Memuat pengaturan…" />}>
        <Settings />
      </Suspense>
    </AccountShell>
  );
}
