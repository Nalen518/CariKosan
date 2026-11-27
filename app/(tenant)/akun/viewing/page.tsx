import type { Metadata } from "next";
import Link from "next/link";
import {
  Calendar,
  CaretRight,
  Chat,
  Check,
  Clock,
  Info,
  MapPin,
  MapTrifold,
  Pencil,
  User,
} from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 17 My Viewings. FR-VIEW-02 (upcoming/past), FR-VIEW-05 (reschedule, cancel), FR-REV-01 (review
// after a completed viewing). API VW-03, VW-06, VW-07. Mockup: reschedule/cancel are not wired.
export const metadata: Metadata = { title: "Viewing Saya" };

const outline = buttonVariants({ variant: "outline" });
const ghost = buttonVariants({ variant: "ghost" });

const upcoming = [
  {
    day: "SEL",
    date: "4",
    month: "Nov",
    name: "Kos Melati Sagan",
    time: "Selasa, 10.00",
    address: "Alamat muncul setelah dikonfirmasi",
    badge: (
      <StatusBadge tone="pending" icon={Info}>
        Menunggu konfirmasi Ibu Sri
      </StatusBadge>
    ),
    actions: (
      <>
        <button type="button" className={outline}>
          <Calendar aria-hidden />
          Atur ulang
        </button>
        <button type="button" className={ghost}>
          Batalkan
        </button>
      </>
    ),
  },
  {
    day: "KAM",
    date: "6",
    month: "Nov",
    name: "Kos Kenanga Sendowo",
    time: "Kamis, 15.00",
    address: "Jl. Sendowo F.12, Sinduadi",
    badge: (
      <StatusBadge tone="success" icon={Check}>
        Dikonfirmasi pemilik
      </StatusBadge>
    ),
    actions: (
      <>
        <Link href="/kos?view=peta" className={outline}>
          <MapTrifold aria-hidden />
          Buka peta
        </Link>
        <Link href="/kos/kos-kenanga-sendowo/tanya" className={ghost}>
          <Chat aria-hidden />
          Chat pemilik
        </Link>
      </>
    ),
  },
];

const done = [
  {
    day: "SEN",
    date: "20",
    month: "Okt",
    name: "Wisma Asri Karangwuni",
    time: "Senin, 13.00",
    address: "Jl. Karangwuni 4, Caturtunggal",
    badge: (
      <StatusBadge tone="success" icon={Check}>
        Kamu tinggal di sini sejak 1 Nov
      </StatusBadge>
    ),
    actions: (
      <Link href="/akun/ulasan/tulis" className={buttonVariants()}>
        <Pencil aria-hidden />
        Tulis ulasan
      </Link>
    ),
  },
  {
    day: "KAM",
    date: "16",
    month: "Okt",
    name: "Kos Dahlia Blimbingsari",
    time: "Kamis, 09.00",
    address: "Jl. Blimbingsari 21",
    badge: (
      <StatusBadge tone="neutral" icon={User}>
        Sudah dilihat, nggak lanjut
      </StatusBadge>
    ),
    actions: (
      <Link href="/kos" className={ghost}>
        <CaretRight aria-hidden />
        Lihat kos lagi
      </Link>
    ),
  },
];

function Group({ title, items, past }: { title: string; items: typeof upcoming; past?: boolean }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-ink text-xl leading-7 font-semibold">{title}</h2>
      <ul className="flex flex-col gap-6">
        {items.map((v) => (
          <li key={v.name} className="bg-background flex items-center gap-5 rounded-lg border p-5">
            <p
              className={`flex h-[88px] w-[72px] flex-col items-center justify-center rounded-[12px] ${past ? "bg-muted text-ink-soft" : "bg-brand-subtle text-primary"}`}
            >
              <span className="text-xs">{v.day}</span>
              <span className={`text-[28px] leading-8 font-bold ${past ? "" : "text-ink"}`}>
                {v.date}
              </span>
              <span className="text-ink-soft text-xs">{v.month}</span>
            </p>
            <span className="bg-placeholder h-[72px] w-24 rounded-md" />
            <div className="flex flex-1 flex-col gap-1">
              <p className="text-ink font-semibold">{v.name}</p>
              <p className="text-ink-soft flex items-center gap-1.5 text-sm">
                <Clock size={16} aria-hidden />
                {v.time}
              </p>
              <p className="text-ink-soft flex items-center gap-1.5 text-sm">
                <MapPin size={16} aria-hidden />
                {v.address}
              </p>
              {v.badge}
            </div>
            <div className="flex flex-col items-end gap-2">{v.actions}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Page() {
  return (
    <AccountShell active="/akun/viewing" reminder="Viewing Selasa 10.00">
      <Group title="Akan datang" items={upcoming} />
      <Group title="Selesai" items={done} past />
    </AccountShell>
  );
}
