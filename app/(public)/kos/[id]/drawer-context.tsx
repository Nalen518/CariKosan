import "server-only";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/alert";
import { buttonVariants } from "@/components/ui/button";
import type { ListingDetail } from "@/lib/contracts/listings";
import { signInHref } from "@/lib/safe-next";
import { sessionDb, type Caller } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/http";
import { sessionCaller } from "@/lib/server/page-auth";
import { uuidParam } from "@/lib/server/params";
import { listingDetail } from "@/lib/server/services/listings";

// Shared by the Ask / Report / Book drawers over Listing Detail: the listing (LST-04) and the caller.
// Read inside <Suspense> (session cookie, Cache Components).

export async function drawerContext(
  rawId: string,
): Promise<{ listing: ListingDetail; caller: Caller | null }> {
  try {
    const [listing, caller] = await Promise.all([
      listingDetail(await sessionDb(), uuidParam(rawId)),
      sessionCaller(),
    ]);
    return { listing, caller };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

/**
 * These actions are tenant-only (§1.4: INQ-01, RPT-01, VW-02). Guests are asked to sign in and come
 * back to this drawer (FR-AUTH-06); owners/admins get a short explanation. Null when allowed.
 */
export function TenantOnly({
  caller,
  path,
  action,
}: {
  caller: Caller | null;
  path: string;
  action: string;
}) {
  if (!caller) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="info" title={`Masuk dulu buat ${action}`}>
          Pakai akun pencari kos. Setelah masuk, kamu balik lagi ke sini.
        </Alert>
        <div className="flex gap-3">
          <Link href={signInHref(path)} className={buttonVariants({ size: "lg" })}>
            Masuk
          </Link>
          <Link
            href={signInHref(path, "daftar")}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Daftar
          </Link>
        </div>
      </div>
    );
  }
  if (!caller.profile.role_chosen) {
    return (
      <Link href={signInHref(path, "peran")} className={buttonVariants({ size: "lg" })}>
        Pilih peran dulu
      </Link>
    );
  }
  if (caller.profile.role !== "tenant") {
    return (
      <Alert tone="info" title="Khusus akun pencari kos">
        Akun pemilik dan admin nggak bisa {action}.
      </Alert>
    );
  }
  if (caller.profile.status === "restricted") {
    return (
      <Alert tone="warning" title="Akunmu sedang dibatasi">
        Kamu masih bisa melihat kos, tapi belum bisa {action}.
      </Alert>
    );
  }
  return null;
}
