import type { Metadata } from "next";
import { Suspense } from "react";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { Drawer, DrawerClose } from "@/components/drawer";
import { StatusBadge } from "@/components/status-badge";
import { initials } from "@/lib/listing-labels";
import ListingDetail from "../page";
import { TenantOnly, drawerContext } from "../drawer-context";
import { Chat } from "./chat";

// Figma 13 Ask Owner: chat drawer over Listing Detail. FR-CHAT-01 (no phone/email shown),
// FR-CHAT-03 (contact-detail warning, D-8 warn-then-allow), FR-CHAT-05 (separate from AI chat).
// API INQ-01…05 + Realtime (§5). The Figma "Biasanya balas dalam 2 jam" line is dropped: no such data.
export const metadata: Metadata = { title: "Tanya Pemilik" };

async function ChatDrawer({ params }: { params: PageProps<"/kos/[id]/tanya">["params"] }) {
  const { id } = await params;
  const { listing, caller } = await drawerContext(id);
  const owner = listing.owner;
  const gate = TenantOnly({ caller, path: `/kos/${listing.id}/tanya`, action: "chat pemilik" });

  return (
    <Drawer
      label={`Chat dengan ${owner.displayName}`}
      closeHref={`/kos/${listing.id}`}
      layout="bare"
    >
      <div className="flex items-center gap-3 border-b pt-5 pr-5 pb-4 pl-6">
        <span className="bg-brand-subtle text-primary grid size-10 shrink-0 place-items-center rounded-full text-xs font-medium">
          {initials(owner.displayName)}
        </span>
        <div className="flex flex-1 flex-col gap-0.5">
          <p className="flex items-center gap-1.5">
            <span className="text-ink font-semibold">{owner.displayName}</span>
            {owner.verified && (
              <StatusBadge tone="success" icon={ShieldCheck}>
                KTP terverifikasi
              </StatusBadge>
            )}
          </p>
          <p className="text-ink-soft text-xs">{listing.kosName}</p>
        </div>
        <DrawerClose href={`/kos/${listing.id}`} />
      </div>
      {gate ? (
        <div className="p-6">{gate}</div>
      ) : (
        <Chat listingId={listing.id} myId={caller!.userId} ownerName={owner.displayName} />
      )}
    </Drawer>
  );
}

export default function Page(props: PageProps<"/kos/[id]/tanya">) {
  return (
    <>
      <ListingDetail params={props.params} searchParams={props.searchParams} />
      <Suspense fallback={null}>
        <ChatDrawer params={props.params} />
      </Suspense>
    </>
  );
}
