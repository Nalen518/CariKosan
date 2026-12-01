import type { Metadata } from "next";
import { Suspense } from "react";
import { Drawer } from "@/components/drawer";
import ListingDetail from "../page";
import { TenantOnly, drawerContext } from "../drawer-context";
import { ReportForm } from "./report-form";

// Figma 14 Report Listing: drawer over Listing Detail. FR-RPT-01 (reason + text), FR-RPT-02 (straight to
// admin queue), FR-RPT-03 (reporter notified). API RPT-01.
// Follows RPT-01 over Figma (decided 19 Nov 2026): the four contract reasons only, no photo upload,
// details required when reason = other.
export const metadata: Metadata = { title: "Laporkan Listing" };

async function ReportDrawer({ params }: { params: PageProps<"/kos/[id]/lapor">["params"] }) {
  const { id } = await params;
  const { listing, caller } = await drawerContext(id);
  const gate = TenantOnly({ caller, path: `/kos/${listing.id}/lapor`, action: "melapor" });
  return (
    <Drawer label="Laporkan listing" closeHref={`/kos/${listing.id}`}>
      <p className="text-ink-soft -mt-3.5 text-sm">
        Laporanmu masuk ke tim kami saat itu juga. Pemilik nggak tahu siapa yang melapor.
      </p>
      {gate ?? <ReportForm listingId={listing.id} />}
    </Drawer>
  );
}

export default function Page(props: PageProps<"/kos/[id]/lapor">) {
  return (
    <>
      <ListingDetail params={props.params} searchParams={props.searchParams} />
      <Suspense fallback={null}>
        <ReportDrawer params={props.params} />
      </Suspense>
    </>
  );
}
