import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { VerificationList } from "./verification-list";

// Admin: Owner Verification Queue (IA v2 §3). No Figma frame: design by Nalen from the SRD (2 Dec
// 2026). FR-VER-03, FR-MOD-05. API ADM-03.
export const metadata: Metadata = { title: "Verifikasi Pemilik" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/verifikasi">
      <Suspense fallback={<p className="text-ink-soft text-sm">Memuat…</p>}>
        <AdminGate path="/admin/verifikasi">
          <VerificationList />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
