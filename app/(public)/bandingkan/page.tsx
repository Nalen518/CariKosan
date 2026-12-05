import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { CompareView } from "./compare-view";
import { PageLoader } from "@/components/page-loader";

// Figma 05 Compare. FR-FAV-02/03, FR-AI-CMP-01/02. API FAV-04 (table), AI-02 (summary + follow-ups).
// The listing set lives in the URL (?ids=a,b,c&campusId=) so it can be shared and reloaded.
export const metadata: Metadata = { title: "Bandingkan" };

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/bandingkan" />
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-6 pb-16 lg:px-20">
        <Suspense fallback={<PageLoader label="Memuat…" />}>
          <CompareView />
        </Suspense>
      </main>
    </div>
  );
}
