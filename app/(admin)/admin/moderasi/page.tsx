import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { ModerationQueue } from "./moderation-queue";
import { PageLoader } from "@/components/page-loader";

// Figma 28 Admin Moderation. FR-MOD-02 (approve/reject, note required to reject), FR-MOD-05 (oldest
// first, count). API ADM-01, ADM-02. Follows the contract over Figma: no automatic checks, similar-photo
// detection, change-type filters or before/after price diff.
export const metadata: Metadata = { title: "Moderasi Listing" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/moderasi">
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <AdminGate path="/admin/moderasi">
          <ModerationQueue />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
