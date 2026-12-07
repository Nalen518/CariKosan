import Link from "next/link";
import {
  Calendar,
  CaretDown,
  Chat,
  Check,
  Eye,
  Flag,
  House,
  IdentificationCard,
  LockKey,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
  Trash,
  User,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { team } from "./team";

// Figma 21–23 About: shared by /tentang, /tentang/verifikasi, /tentang/ai-bertanggung-jawab. NFR-PRIV-05 (grounding, logging, what is stored),
// FR-AI-S-04, FR-VER-05/07, FR-REV-02, FR-AILOG-01, C-6.
// Follows the SRD over Figma: AI requests ARE logged; listings of unverified owners do appear, marked
// (D-5); no "report AI answer" button (no endpoint).

const views = [
  {
    id: "cara-kerja-ai",
    href: "/tentang",
    label: "Cara kerja AI",
    title: ["Ceritain kos impianmu,", "AI yang carikan"],
    intro:
      "Kamu nggak perlu belajar filter. Tulis aja maumu pakai bahasa sehari-hari, AI kami ubah jadi pencarian di listing CariKosan.",
    body: <HowAi />,
  },
  {
    id: "verifikasi",
    href: "/tentang/verifikasi",
    label: "Cara verifikasi",
    title: ["Dua badge yang bikin", "kamu bisa percaya"],
    intro:
      "Pemilik dicek KTP-nya. Ulasan cuma dari yang beneran pernah tinggal. Dua hal ini yang bedain CariKosan dari grup WhatsApp dan iklan tempel.",
    body: <Verification />,
  },
  {
    id: "ai-bertanggung-jawab",
    href: "/tentang/ai-bertanggung-jawab",
    label: "AI yang bertanggung jawab",
    title: ["AI yang membantu,", "bukan yang mengarang"],
    intro:
      "Cari kos itu keputusan besar. Jadi AI kami punya aturan yang jelas soal apa yang boleh dan nggak boleh dilakukan.",
    body: <Responsible />,
  },
  {
    id: "tim",
    href: "/tentang/tim",
    label: "Tim pengembang",
    title: ["Tim di balik", "CariKosan"],
    intro: "Orang-orang yang membangun CariKosan dan peran masing-masing.",
    body: <Team />,
  },
];

// Names, NIM and roles live in ./team.ts.
function Team() {
  return (
    <section className="bg-cream flex flex-col gap-6 rounded-[20px] p-8">
      <h2 className={h2}>Tim pengembang</h2>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {team.map((m) => (
          <li key={m.nim} className="bg-background flex items-start gap-4 rounded-lg border p-6">
            <span className={iconBox}>
              <User size={24} aria-hidden className="text-primary" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-ink text-lg leading-7 font-semibold">{m.name}</p>
              <p className="text-muted-foreground text-sm">NIM {m.nim}</p>
              <p className="text-ink-soft text-sm leading-6">{m.role}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const h2 = "text-ink text-[28px] leading-9 font-bold tracking-[-0.25px]";
const iconBox = "bg-cream grid size-11 shrink-0 place-items-center rounded-md";

function HowAi() {
  const steps = [
    [Pencil, "Kamu cerita", "Misal: kos putri dekat FT UGM, maks 1,5 juta, bisa masak."],
    [
      SlidersHorizontal,
      "AI pahami jadi filter",
      "Gender, area, harga, fasilitas. Filternya kamu lihat dan bisa diubah.",
    ],
    [
      ShieldCheck,
      "Cari di listing CariKosan",
      "AI cuma cari di database CariKosan, nggak dari internet.",
    ],
    [Chat, "Jawab dengan sumber", "Setiap jawaban cuma pakai data listing hasil pencarianmu."],
  ] as const;
  const never = [
    "Ngarang listing yang nggak ada",
    "Melatih model dari obrolanmu",
    "Booking atau bayar otomatis",
    "Nego harga ke pemilik",
  ];
  return (
    <>
      <section className="flex flex-col gap-8">
        <h2 className={h2}>Empat langkah di balik layar</h2>
        <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([Icon, title, text], i) => (
            <li key={title} className="bg-background flex flex-col gap-3.5 rounded-lg border p-6">
              <p className="flex items-center gap-3.5">
                <span className="bg-ink grid size-8 place-items-center rounded-full text-sm font-medium text-white">
                  {i + 1}
                </span>
                <Icon size={22} className="text-icon" aria-hidden />
              </p>
              <h3 className="text-ink font-semibold">{title}</h3>
              <p className="text-ink-soft text-sm">{text}</p>
            </li>
          ))}
        </ol>
        <div className="bg-cream grid grid-cols-1 gap-10 rounded-[20px] p-8 lg:grid-cols-2">
          <div className="flex flex-col items-start gap-4">
            <p className="text-muted-foreground text-sm">Contoh</p>
            <p className="bg-ink w-full max-w-[280px] self-end rounded-lg rounded-br-[4px] px-3 py-2 text-sm text-white">
              kos putri dekat FT UGM, budget 1,5 juta, bisa masak
            </p>
            <CaretDown size={22} className="text-icon" aria-label="dipahami sebagai" />
            <ul className="flex flex-wrap gap-2">
              {["Kos putri", "Maks Rp1,5 juta", "Dekat FT UGM", "Boleh masak"].map((f) => (
                <li
                  key={f}
                  className="border-primary bg-brand-subtle text-primary flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium"
                >
                  <Check size={16} aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-center gap-3">
            <h3 className="text-ink font-semibold">Kalau maumu kurang jelas</h3>
            <div className="bg-muted flex flex-col gap-2 rounded-lg p-3">
              <p className="text-ink text-sm">Tenang yang kayak gimana nih?</p>
              <ul className="flex flex-wrap gap-2">
                {["Jauh dari jalan raya", "Ada jam malam"].map((o) => (
                  <li
                    key={o}
                    className="border-border-strong bg-background text-ink flex h-9 items-center rounded-full border px-4 text-sm font-medium"
                  >
                    {o}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-ink-soft text-sm">
              AI nanya balik, nggak nebak. Budget, area, dan tipe kos yang sudah kamu sebut tetap
              dipakai.
            </p>
          </div>
        </div>
      </section>
      <section className="flex flex-col items-start gap-5">
        <h2 className={h2}>Yang AI nggak lakukan</h2>
        <ul className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {never.map((n) => (
            <li
              key={n}
              className="bg-background text-ink flex items-center gap-3 rounded-[12px] border p-4 text-sm font-semibold"
            >
              <X size={18} className="text-destructive shrink-0" aria-hidden />
              {n}
            </li>
          ))}
        </ul>
        <Link href="/cari" className={buttonVariants({ size: "lg" })}>
          <Chat aria-hidden />
          Coba cari pakai AI
        </Link>
      </section>
    </>
  );
}

function Verification() {
  const badges = [
    {
      title: "Pemilik terverifikasi",
      note: "Sekali verifikasi, badge muncul di semua kamar.",
      steps: [
        [
          IdentificationCard,
          "Pemilik upload foto KTP",
          "Dengan persetujuan, cuma dipakai untuk verifikasi.",
        ],
        [
          Eye,
          "OCR baca NIK, nama, tanggal lahir",
          "Sistem membaca data, lalu dicek manual oleh admin.",
        ],
        [
          Check,
          "Admin cocokkan dan putuskan",
          "Kalau foto buram, admin cek manual. Nggak ada tolak otomatis.",
        ],
      ],
      result: (
        <StatusBadge tone="success" icon={ShieldCheck}>
          Terverifikasi
        </StatusBadge>
      ),
    },
    {
      title: "Ulasan penghuni asli",
      note: "Nggak bisa nulis ulasan cuma karena mampir.",
      steps: [
        [Calendar, "Penyewa booking viewing", "Lewat CariKosan, jadwalnya tercatat."],
        [House, "Pemilik konfirmasi dia tinggal", "Setelah penyewa benar-benar masuk kos."],
        [Pencil, "Ulasan terbuka", "Tampil dengan badge dan periode tinggalnya."],
      ],
      result: (
        <StatusBadge tone="success" icon={Check}>
          Ngekos Jan s.d. Jun 2026
        </StatusBadge>
      ),
    },
  ] as const;
  const ktp = [
    [LockKey, "Disimpan tertutup", "Foto KTP di penyimpanan privat, hasil OCR dienkripsi."],
    [Eye, "Akses 5 menit", "Admin buka lewat link yang kedaluwarsa dalam 5 menit."],
    [Trash, "Dihapus setelah keputusan", "Foto dan hasil OCR dihapus otomatis."],
    [ShieldCheck, "NIK nggak pernah publik", "Yang tampil cuma badge Terverifikasi."],
  ] as const;
  return (
    <>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {badges.map((b) => (
          <section
            key={b.title}
            className="bg-background flex flex-col gap-6 rounded-[20px] border p-7"
          >
            <h2 className="text-ink text-xl leading-7 font-semibold">{b.title}</h2>
            <p className="text-ink-soft text-sm">{b.note}</p>
            <ol className="flex flex-col gap-8">
              {b.steps.map(([Icon, title, text]) => (
                <li key={title} className="flex items-start gap-4">
                  <span className={iconBox}>
                    <Icon size={20} className="text-icon" aria-hidden />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-ink font-semibold">{title}</span>
                    <span className="text-ink-soft text-sm">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="text-ink-soft flex items-center gap-2.5 border-t pt-4 text-sm">
              Hasilnya: {b.result}
            </p>
          </section>
        ))}
      </div>
      <section className="flex flex-col gap-5">
        <h2 className={h2}>Data KTP diperlakukan dengan hati-hati</h2>
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ktp.map(([Icon, title, text]) => (
            <li key={title} className="bg-cream flex flex-col gap-3 rounded-lg p-5">
              <Icon size={24} className="text-icon" aria-hidden />
              <h3 className="text-ink font-semibold">{title}</h3>
              <p className="text-ink-soft text-sm">{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Responsible() {
  const commitments = [
    [
      ShieldCheck,
      "Cuma dari data CariKosan",
      "AI hanya menjawab dari listing di CariKosan. Pemilik yang belum diverifikasi ditandai. Kalau nggak ada yang cocok, AI bilang nggak ada, lalu menawarkan yang paling mendekati.",
    ],
    [Eye, "Selalu terlihat", "Filter yang dipahami AI ditampilkan dan bisa kamu ubah kapan aja."],
    [
      LockKey,
      "Apa yang disimpan",
      "Permintaan dan jawaban AI dicatat untuk keamanan (tamu: ID sesi dan IP yang disamarkan). Nggak dipakai buat melatih model.",
    ],
    [
      User,
      "Keputusan tetap di kamu",
      "AI nggak booking, nggak bayar, dan nggak nego. Semua langkah penting kamu yang klik.",
    ],
    [
      Flag,
      "Diawasi manusia",
      "Tim kami meninjau log pencarian untuk menangkap penyalahgunaan dan jawaban yang keliru.",
    ],
  ] as const;
  return (
    <section className="flex flex-col gap-10">
      <h2 className={h2}>Lima komitmen kami</h2>
      <ul className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {commitments.map(([Icon, title, text]) => (
          <li key={title} className="bg-background flex flex-col gap-4 rounded-lg border p-6">
            <span className={iconBox}>
              <Icon size={22} className="text-icon" aria-hidden />
            </span>
            <h3 className="text-ink font-semibold">{title}</h3>
            <p className="text-ink-soft text-sm">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function About({ active }: { active: string }) {
  const view = views.find((v) => v.id === active) ?? views[0];
  return (
    <main className="relative z-10">
      <header className="bg-cream">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-start gap-6 px-4 py-14 lg:px-20">
          <nav aria-label="Bagian Tentang" className="flex flex-wrap gap-2">
            {views.map((v) => (
              <Link
                key={v.id}
                href={v.href}
                aria-current={v === view ? "page" : undefined}
                className="border-border-strong bg-background text-ink aria-[current=page]:border-primary aria-[current=page]:bg-brand-subtle aria-[current=page]:text-primary flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium"
              >
                {v === view && <Check size={16} aria-hidden />}
                {v.label}
              </Link>
            ))}
          </nav>
          <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-1px] lg:text-5xl lg:leading-14">
            {view.title[0]}
            <br />
            {view.title[1]}
          </h1>
          <p className="text-ink-soft max-w-[720px]">{view.intro}</p>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-14 px-4 pt-16 pb-32 lg:px-20">
        {view.body}
      </div>
    </main>
  );
}

/** Figma 21–23: one static page per section, so each URL renders its own content right away. */
export function AboutPage({ active }: { active: (typeof views)[number]["id"] }) {
  return (
    <div className="paper-grain bg-background flex min-h-full flex-col">
      <SiteHeader active="/tentang" />
      <About active={active} />
      <SiteFooter roofline />
    </div>
  );
}
