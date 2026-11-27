import type { Metadata } from "next";
import { AboutPage } from "../about";

export const metadata: Metadata = { title: "Tentang: Cara Verifikasi" };

export default function Page() {
  return <AboutPage active="verifikasi" />;
}
