import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { requirePageCaller } from "@/lib/server/page-auth";
import { OwnerCalendar } from "./owner-calendar";
import { PageLoader } from "@/components/page-loader";

// Figma 25 Owner Calendar. FR-VIEW-01 (weekly hours), FR-VIEW-02 (bookings with inquiry ref),
// FR-VIEW-06/07 (confirm, confirm stay). API VW-04…10, OWN-11/12.
export const metadata: Metadata = { title: "Jadwal Viewing" };

async function Gate() {
  await requirePageCaller("/pemilik/jadwal", "owner");
  return <OwnerCalendar />;
}

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/jadwal">
      <Suspense fallback={<PageLoader label="Memuat jadwal…" />}>
        <Gate />
      </Suspense>
    </ConsoleShell>
  );
}
