import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// Kebijakan privasi (UU PDP No. 27/2022). Draft written only from what the SRD and the code already
// do: NFR-PRIV-01…05, FR-AUTH-05/07/08, FR-VER-05/07, FR-AILOG-01, NFR-SEC-03/04, OI-4/OI-7.
// Needed as the privacy policy link of the Google OAuth consent screen. No Figma frame.
// REVIEW BEFORE MERGE: the contact address and the effective date are placeholders to confirm.
export const metadata: Metadata = { title: "Kebijakan Privasi" };

const UPDATED = "2 Desember 2026";
const CONTACT = "admin@carikosan.xyz"; // TODO(review): confirm the contact address for privacy requests

const h2 = "text-ink text-xl leading-7 font-semibold";
const p = "text-ink-soft text-sm leading-6";
const li = "text-ink-soft text-sm leading-6";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className={h2}>{title}</h2>
      {children}
    </section>
  );
}

export default function Page() {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8 px-4 pt-10 pb-16">
        <div className="flex flex-col gap-2">
          <h1 className="page-title">Kebijakan privasi</h1>
          <p className="text-muted-foreground text-sm">Terakhir diperbarui {UPDATED}</p>
          <p className={p}>
            CariKosan membantu mahasiswa mencari kos di sekitar UGM. Halaman ini menjelaskan data
            apa yang kami simpan, untuk apa, berapa lama, dan apa yang bisa kamu lakukan dengan
            datamu. Kami mengikuti UU Pelindungan Data Pribadi (UU No. 27 Tahun 2022).
          </p>
        </div>

        <Section title="Data yang kami simpan">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li className={li}>
              <b className="text-ink">Akun:</b> nama tampilan, email, peran (penyewa atau pemilik),
              dan nomor HP kalau kamu mengisinya. Kalau masuk dengan Google, kami menerima nama dan
              email dari akun Google-mu.
            </li>
            <li className={li}>
              <b className="text-ink">Aktivitas di CariKosan:</b> kos yang kamu simpan, jadwal
              viewing, ulasan, pesan dengan pemilik, laporan, dan notifikasi.
            </li>
            <li className={li}>
              <b className="text-ink">Untuk pemilik:</b> data listing dan foto kos, serta foto KTP
              untuk verifikasi (lihat bagian KTP di bawah).
            </li>
            <li className={li}>
              <b className="text-ink">Pencarian AI:</b> pertanyaanmu, jawaban AI, dan kos yang
              ditampilkan, untuk keamanan dan pengecekan oleh tim.
            </li>
          </ul>
        </Section>

        <Section title="Nomor HP dan email tidak dibagikan">
          <p className={p}>
            Nomor HP dan emailmu tidak pernah ditampilkan ke pengguna lain. Chat dengan pemilik
            berjalan di dalam aplikasi. Kalau kamu menulis nomor HP atau kontak lain di chat, kamu
            akan diberi peringatan dulu sebelum pesan terkirim.
          </p>
        </Section>

        <Section title="KTP pemilik">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li className={li}>
              Foto KTP hanya diunggah setelah pemilik menyetujui teks persetujuan.
            </li>
            <li className={li}>
              Foto disimpan di tempat penyimpanan tertutup. NIK, nama, dan tanggal lahir hasil
              pembacaan otomatis (OCR) disimpan terenkripsi dan tidak pernah ditampilkan ke publik.
            </li>
            <li className={li}>
              Begitu tim memutuskan (disetujui atau ditolak), foto KTP dihapus dan NIK, nama, serta
              tanggal lahir dikosongkan. Yang tersisa hanya status dan alasan keputusan.
            </li>
            <li className={li}>
              Foto KTP yang diunggah tapi tidak pernah dikirim dihapus setelah 24 jam.
            </li>
          </ul>
        </Section>

        <Section title="Pencarian AI">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li className={li}>
              Setiap pencarian AI dicatat (pertanyaan, jawaban, waktu, dan akunmu, atau sesi anonim
              kalau belum masuk). Catatan ini disimpan 90 hari, lalu dihapus otomatis.
            </li>
            <li className={li}>
              Untuk pengguna yang belum masuk, alamat IP hanya disimpan dalam bentuk acak (hash),
              bukan alamat aslinya.
            </li>
            <li className={li}>
              Percakapanmu tidak dipakai untuk melatih model AI. Penyedia AI yang kami pakai diminta
              tidak menyimpan atau melatih model dengan data ini.
            </li>
          </ul>
          <p className={p}>
            Penjelasan lengkap ada di{" "}
            <Link href="/tentang/ai-bertanggung-jawab" className="text-primary underline">
              AI yang bertanggung jawab
            </Link>
            .
          </p>
        </Section>

        <Section title="Layanan pihak ketiga">
          <p className={p}>Untuk menjalankan CariKosan, data diproses oleh layanan berikut:</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li className={li}>Supabase: database, akun, dan penyimpanan file.</li>
            <li className={li}>Vercel: hosting situs.</li>
            <li className={li}>OpenRouter: model AI untuk pencarian dan perbandingan.</li>
            <li className={li}>
              Railway: layanan pembaca KTP (OCR). Foto dan hasilnya tidak disimpan di sana.
            </li>
            <li className={li}>Resend: pengiriman email notifikasi.</li>
            <li className={li}>Google: masuk dengan akun Google, kalau kamu memilihnya.</li>
          </ul>
          <p className={p}>
            Kami tidak memakai iklan atau pelacak analitik. Cookie hanya dipakai untuk menjaga kamu
            tetap masuk.
          </p>
        </Section>

        <Section title="Hakmu atas data">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li className={li}>
              <b className="text-ink">Unduh datamu</b> dalam bentuk file dari halaman Pengaturan.
            </li>
            <li className={li}>
              <b className="text-ink">Hapus akunmu</b> dari halaman Pengaturan. Data pribadimu
              dihapus. Ulasan dan pesan tetap ada, tapi namanya diganti &quot;Pengguna
              terhapus&quot;. Listing milik pemilik dinonaktifkan dan viewing yang masih terbuka
              dibatalkan.
            </li>
            <li className={li}>
              <b className="text-ink">Atur email notifikasi</b> di halaman Pengaturan.
            </li>
          </ul>
        </Section>

        <Section title="Hubungi kami">
          <p className={p}>
            Pertanyaan atau permintaan soal datamu bisa dikirim ke{" "}
            <a href={`mailto:${CONTACT}`} className="text-primary underline">
              {CONTACT}
            </a>
            .
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
