import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { buttonVariants } from "@/components/ui/button";
import { AdminGate } from "../../admin-gate";
import { VerificationReview } from "../verification-review";
import { PageLoader } from "@/components/page-loader";

// Figma 09 Admin Verification + Figma 32 (decided). API ADM-04, ADM-05. See verification-review.tsx.
export const metadata: Metadata = { title: "Verifikasi Pemilik" };

async function Review({ params }: { params: PageProps<"/admin/verifikasi/[id]">["params"] }) {
  const { id } = await params;
  return (
    <AdminGate path={`/admin/verifikasi/${id}`}>
      <VerificationReview id={id} />
    </AdminGate>
  );
}

export default function Page(props: PageProps<"/admin/verifikasi/[id]">) {
  return (
    <ConsoleShell console="admin" active="/admin/verifikasi">
      <Link
        href="/admin/verifikasi"
        className={`${buttonVariants({ variant: "ghost" })} self-start`}
      >
        Antrean verifikasi
      </Link>
      <Suspense fallback={<PageLoader label="Memuat…" />}>
        <Review params={props.params} />
      </Suspense>
    </ConsoleShell>
  );
}
