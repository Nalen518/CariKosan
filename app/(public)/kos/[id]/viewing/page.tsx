import type { Metadata } from "next";
import { Suspense } from "react";
import { Drawer } from "@/components/drawer";
import { rupiah } from "@/lib/pricing";
import ListingDetail from "../page";
import { TenantOnly, drawerContext } from "../drawer-context";
import { BookingForm } from "./booking-form";

// Figma 04 Book Viewing: drawer over Listing Detail. FR-VIEW-01 (free slots), FR-VIEW-02 (book),
// FR-VIEW-04 (24 h note), FR-VIEW-05 (?atur=<viewingId> proposes a new time). API VW-01, VW-02, VW-07.
export const metadata: Metadata = { title: "Ajukan Viewing" };

async function BookingDrawer({ params, searchParams }: PageProps<"/kos/[id]/viewing">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { listing, caller } = await drawerContext(id);
  const reschedule = typeof sp.atur === "string" ? sp.atur : undefined;
  const path = `/kos/${listing.id}/viewing${reschedule ? `?atur=${reschedule}` : ""}`;
  const gate = TenantOnly({ caller, path, action: "ajukan viewing" });
  const cover = listing.photos[0]?.url;

  return (
    <Drawer
      label={reschedule ? "Atur ulang viewing" : "Ajukan viewing"}
      closeHref={reschedule ? "/akun/viewing" : `/kos/${listing.id}`}
    >
      <div className="bg-cream flex items-center gap-3 rounded-[12px] p-3">
        <span className="bg-placeholder size-14 shrink-0 overflow-hidden rounded-[8px]">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
            <img src={cover} alt="" className="size-full object-cover" />
          )}
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="text-ink text-sm font-semibold">{listing.kosName}</p>
          <p className="text-ink-soft text-xs">
            {rupiah(listing.price.monthlyTotal)} /bulan, semua sudah termasuk
          </p>
        </div>
      </div>
      {gate ?? <BookingForm listingId={listing.id} rescheduleId={reschedule} />}
    </Drawer>
  );
}

export default function Page(props: PageProps<"/kos/[id]/viewing">) {
  return (
    <>
      <ListingDetail params={props.params} searchParams={props.searchParams} />
      <Suspense fallback={null}>
        <BookingDrawer params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
