import type { Metadata } from "next";
import { AboutPage } from "./about";

export const metadata: Metadata = { title: "Tentang: Cara Kerja AI" };

export default function Page() {
  return <AboutPage active="cara-kerja-ai" />;
}
