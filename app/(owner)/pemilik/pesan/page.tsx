import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { requirePageCaller } from "@/lib/server/page-auth";
import { OwnerInbox } from "./owner-inbox";
import { PageLoader } from "@/components/page-loader";

// Figma 24 Owner Inbox. FR-CHAT-02/04 (unread first, snippet), FR-VIEW-07 (confirm from the thread),
// FR-AUTH-05 (no phone/email shown). API INQ-02/03/04/05 + Realtime, VW-04, VW-05.
// Not from Figma: the canned reply chip and "Akun terverifikasi email" (no such data in the contract).
export const metadata: Metadata = { title: "Pesan Masuk" };

async function Inbox() {
  const caller = await requirePageCaller("/pemilik/pesan", "owner");
  return <OwnerInbox myId={caller.userId} />;
}

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/pesan" flush>
      <Suspense fallback={<PageLoader label="Memuat pesan…" />}>
        <Inbox />
      </Suspense>
    </ConsoleShell>
  );
}
