import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { AdminGate } from "../admin-gate";
import { AiLogs } from "./ai-logs";
import { PageLoader } from "@/components/page-loader";

// Figma 30 Admin AI Logs. FR-AILOG-02/03/04. API ADM-08 (date + classification, incl. out_of_scope),
// ADM-09 (dismiss/warn/restrict/escalate, note required).
export const metadata: Metadata = { title: "Log AI" };

export default function Page() {
  return (
    <ConsoleShell console="admin" active="/admin/ai-logs">
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <AdminGate path="/admin/ai-logs">
          <AiLogs />
        </AdminGate>
      </Suspense>
    </ConsoleShell>
  );
}
