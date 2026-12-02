import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { buttonVariants } from "@/components/ui/button";
import { must } from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";
import { requirePageCaller } from "@/lib/server/page-auth";
import { uuidParam } from "@/lib/server/params";
import { getOwnListing } from "@/lib/server/services/owner-listings";
import { ListingEditor } from "./listing-editor";
import { PageLoader } from "@/components/page-loader";

// Figma 26 Listing Editor. ?id=<listing> edits (OWN-03/04), no id creates a draft (OWN-02). Areas: REF-02.
export const metadata: Metadata = { title: "Edit Kamar" };

async function Editor({
  searchParams,
}: {
  searchParams: PageProps<"/pemilik/listing/edit">["searchParams"];
}) {
  const { id } = await searchParams;
  const listingId = typeof id === "string" ? id : undefined;
  const caller = await requirePageCaller(
    `/pemilik/listing/edit${listingId ? `?id=${listingId}` : ""}`,
    "owner",
  );
  const areas = must(await caller.db.from("areas").select("name").order("name")).map((a) => a.name);
  let listing = null;
  if (listingId) {
    try {
      listing = await getOwnListing(caller, uuidParam(listingId));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) notFound();
      throw err;
    }
  }
  return <ListingEditor key={listing?.id ?? "new"} initial={listing} areas={areas} />;
}

export default function Page(props: PageProps<"/pemilik/listing/edit">) {
  return (
    <ConsoleShell console="owner" active="/pemilik/listing">
      <Link
        href="/pemilik/listing"
        className={`${buttonVariants({ variant: "ghost" })} self-start`}
      >
        Kos saya
      </Link>
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <Editor searchParams={props.searchParams} />
      </Suspense>
    </ConsoleShell>
  );
}
