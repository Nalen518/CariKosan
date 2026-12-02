import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { AuditLog } from "./audit-log";
import { PageLoader } from "@/components/page-loader";

// Admin: Audit Log (IA v2 §3). No Figma frame: design by Nalen from the SRD (2 Dec 2026).
// FR-MOD-01/04. API ADM-12 (read-only).
export const metadata: Metadata = { title: "Audit Log" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/audit">
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <AdminGate path="/admin/audit">
          <AuditLog />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
