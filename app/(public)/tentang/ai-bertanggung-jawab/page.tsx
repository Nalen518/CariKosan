import type { Metadata } from "next";
import { AboutPage } from "../about";

export const metadata: Metadata = { title: "Tentang: AI yang Bertanggung Jawab" };

export default function Page() {
  return <AboutPage active="ai-bertanggung-jawab" />;
}
