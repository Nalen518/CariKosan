import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { Users } from "./users";

// Figma 31 Admin Users. FR-MOD-03 (warn/restrict/suspend/restore with reason, D-2). API ADM-10, ADM-11.
// Follows the contract over Figma: account statuses only (active/warned/restricted/suspended), guests are
// not users, no blocked-message or flagged-photo records, no listing/report counts (not in ADM-10).
export const metadata: Metadata = { title: "Pengguna" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/pengguna">
      <Suspense fallback={<p className="text-ink-soft text-sm">Memuat…</p>}>
        <AdminGate path="/admin/pengguna">
          <Users />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
