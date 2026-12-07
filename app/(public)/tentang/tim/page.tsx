import type { Metadata } from "next";
import { AboutPage } from "../about";

export const metadata: Metadata = { title: "Tentang: Tim Pengembang" };

export default function Page() {
  return <AboutPage active="tim" />;
}
