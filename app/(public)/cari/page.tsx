import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { AiSearch } from "./ai-search";
import { PageLoader } from "@/components/page-loader";

// Figma 02 AI Results. FR-AI-S, FR-AI-C, FR-AI-S-07. API AI-01 (client side: the conversation is kept
// in the browser and sent with each call, contract §3.5).
export const metadata: Metadata = { title: "Hasil Pencarian AI" };

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/kos" />
      <Suspense fallback={<PageLoader />}>
        <AiSearch />
      </Suspense>
    </div>
  );
}
