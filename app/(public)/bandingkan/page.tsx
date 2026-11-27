import type { Metadata } from "next";
import Link from "next/link";
import { Check, ShieldCheck, Star, Trash, X } from "@phosphor-icons/react/dist/ssr";
import { AiAskBox } from "@/components/ai-ask-box";
import { rupiah } from "@/components/listing-card";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// Figma 05 Compare. FR-FAV-02 (side-by-side table), FR-FAV-03 + FR-AI-CMP-01/02 (AI summary + follow-up).
// API FAV-04 (table), AI-02 (summary). Mockup: Figma listings; wiring comes later.
export const metadata: Metadata = { title: "Bandingkan" };

const features = [
  "Boleh masak",
  "Kamar mandi dalam",
  "Parkir motor",
  "AC",
  "Jam malam (lebih aman)",
];

const listings = [
  {
    id: "kos-melati-sagan",
    name: "Kos Melati Sagan",
    price: 1450000,
    distance: "1,2 km",
    has: [true, true, true, false, true],
    rating: "4,7",
    reviews: 18,
  },
  {
    id: "kos-bu-ratmi",
    name: "Kos Bu Ratmi",
    price: 1300000,
    priceTag: "Paling hemat",
    distance: "1,4 km",
    has: [true, false, false, false, true],
    rating: "4,6",
    reviews: 14,
  },
  {
    id: "kos-kenanga-sendowo",
    name: "Kos Kenanga Sendowo",
    price: 1600000,
    distance: "800 m",
    distanceTag: "Paling dekat",
    has: [true, true, true, true, false],
    rating: "4,8",
    reviews: 12,
  },
];

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-success-subtle text-success flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
      <Check size={14} className="text-success-icon" aria-hidden />
      {children}
    </span>
  );
}

const rowHead = "text-ink-soft w-[240px] py-4 pr-4 pl-5 text-left align-top text-sm font-semibold";
const cell = "p-4 align-top";

export default function Page() {
  return (
    <div className="paper-grain bg-cream flex min-h-full flex-col">
      <SiteHeader active="/bandingkan" role="tenant" />
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-20 pt-6 pb-16">
        <Link href="/cari" className={`${buttonVariants({ variant: "ghost" })} self-start`}>
          Kembali ke hasil
        </Link>

        <div className="flex flex-col gap-1">
          <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">
            Bandingkan 3 kos
          </h1>
          <p className="text-ink-soft text-sm">
            Semua harga sudah all-in per bulan. Data diambil dari listing terverifikasi.
          </p>
        </div>

        <section className="bg-background flex gap-4 rounded-lg border p-5">
          <span className="bg-brand-subtle grid size-10 shrink-0 place-items-center rounded-full">
            {/* eslint-disable-next-line @next/next/no-img-element -- Figma "chat-ai" icon */}
            <img src="/images/icon-chat-ai.svg" alt="" width={20} height={20} />
          </span>
          <div className="flex flex-1 flex-col gap-2.5">
            <h2 className="text-ink font-semibold">Ringkasan dari AI</h2>
            <p className="text-ink text-sm">
              Kos Bu Ratmi paling hemat, Rp1.300.000. Kos Kenanga Sendowo paling dekat ke FT UGM dan
              ada AC, tapi paling mahal. Kos Melati Sagan di tengah-tengah dan ulasannya paling
              banyak. Kalau kamu butuh kamar mandi dalam, pilihannya Melati Sagan atau Kenanga
              Sendowo.
            </p>
            {/* FR-AI-CMP-02: answers come only from these listings */}
            <p className="text-muted-foreground text-xs">
              Dari 3 listing terverifikasi yang kamu pilih
            </p>
            <AiAskBox
              action="/bandingkan"
              label="Tanya lagi tentang kos yang dibandingkan"
              placeholder="Tanya lagi, misal: mana yang paling tenang?"
              className="w-[560px]"
            />
          </div>
        </section>

        <div className="bg-background overflow-hidden rounded-lg border">
          <table className="w-full table-fixed border-collapse">
            <caption className="sr-only">Perbandingan 3 kos</caption>
            <colgroup>
              <col className="w-[240px]" />
            </colgroup>
            <thead>
              <tr>
                <td />
                {listings.map((l) => (
                  <th key={l.id} scope="col" className={`${cell} text-left`}>
                    <div className="bg-placeholder mb-1.5 h-[150px] rounded-[12px]" />
                    <span className="text-ink font-semibold">{l.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              <tr>
                <th scope="row" className={rowHead}>
                  Harga all-in per bulan
                </th>
                {listings.map((l) => (
                  <td key={l.id} className={cell}>
                    <p className="text-ink text-lg leading-6 font-bold">{rupiah(l.price)}</p>
                    {l.priceTag && (
                      <div className="mt-1.5">
                        <Tag>{l.priceTag}</Tag>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Jarak ke FT UGM
                </th>
                {listings.map((l) => (
                  <td key={l.id} className={cell}>
                    <p className="text-ink leading-6">{l.distance}</p>
                    {l.distanceTag && (
                      <div className="mt-1.5">
                        <Tag>{l.distanceTag}</Tag>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Fasilitas
                </th>
                {listings.map((l) => (
                  <td key={l.id} className={cell}>
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {features.map((f, i) =>
                        l.has[i] ? (
                          <li key={f} className="text-ink flex items-center gap-2">
                            <Check size={16} className="text-icon" aria-hidden />
                            {f}
                          </li>
                        ) : (
                          <li key={f} className="text-muted-foreground flex items-center gap-2">
                            <X size={16} aria-hidden />
                            <span>
                              <span className="sr-only">Tidak ada: </span>
                              {f}
                            </span>
                          </li>
                        ),
                      )}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Pemilik
                </th>
                {listings.map((l) => (
                  <td key={l.id} className={cell}>
                    <span className="bg-success-subtle text-success flex w-fit items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                      <ShieldCheck size={14} className="text-success-icon" aria-hidden />
                      Terverifikasi
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={rowHead}>
                  Rating penghuni
                </th>
                {listings.map((l) => (
                  <td key={l.id} className={`${cell} text-ink text-sm`}>
                    <span className="flex items-center gap-1.5">
                      <Star size={16} weight="fill" className="text-rating" aria-hidden />
                      {l.rating} ({l.reviews})
                    </span>
                  </td>
                ))}
              </tr>
              <tr className="bg-cream">
                <td />
                {listings.map((l) => (
                  <td key={l.id} className={cell}>
                    <div className="flex gap-2">
                      <Link href={`/kos/${l.id}`} className={buttonVariants()}>
                        Lihat detail
                      </Link>
                      <button
                        type="button"
                        aria-label={`Hapus ${l.name} dari perbandingan`}
                        className={buttonVariants({ variant: "ghost" })}
                      >
                        <Trash aria-hidden />
                        Hapus
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
