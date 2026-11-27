import type { Metadata } from "next";

// Placeholder. Sitemap: My Account: My Viewings — see docs/CariKosan_Information_Architecture_v2.md §3.
export const metadata: Metadata = { title: "Jadwal Viewing Saya" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Jadwal Viewing Saya</h1>
    </main>
  );
}
