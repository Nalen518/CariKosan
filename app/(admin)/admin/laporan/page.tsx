import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { ReportsQueue } from "./reports-queue";
import { PageLoader } from "@/components/page-loader";

// Figma 29 Admin Reports. FR-RPT-02/03, FR-MOD-05. API ADM-06, ADM-07 (outcome + note, listing and
// owner actions). Follows the contract over Figma: RPT-01 reasons only, status open/resolved (no
// "investigating"), no "system signals". No owner line: ADM-06 does not return the listing owner.
export const metadata: Metadata = { title: "Laporan" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/laporan">
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <AdminGate path="/admin/laporan">
          <ReportsQueue />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
