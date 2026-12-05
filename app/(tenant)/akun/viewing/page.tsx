import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  CaretRight,
  Check,
  Clock,
  Info,
  MapPin,
  Pencil,
  User,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { AccountShell } from "@/components/account-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { Viewing } from "@/lib/contracts/viewings";
import { dateTile, dayTimeLabel } from "@/lib/format-date";
import { monthLabel } from "@/lib/listing-labels";
import { requirePageCaller } from "@/lib/server/page-auth";
import { myReviews } from "@/lib/server/services/reviews";
import { myViewings } from "@/lib/server/services/viewings";
import { UpcomingActions } from "./viewing-actions";
import { PageLoader } from "@/components/page-loader";

// Figma 17 My Viewings. FR-VIEW-02 (upcoming/past), FR-VIEW-05 (reschedule, cancel), FR-REV-01 (review
// after a completed viewing). API VW-03, VW-06, VW-07, VW-08, REV-03 (hides "Tulis ulasan" once written).
// The Viewing object has no address, so the card shows the area and links to the listing.
export const metadata: Metadata = { title: "Viewing Saya" };

const ghost = buttonVariants({ variant: "ghost" });

function badge(v: Viewing, past: boolean) {
  if (v.status === "requested" && !past)
    return (
      <StatusBadge tone="pending" icon={Info}>
        Menunggu konfirmasi pemilik
      </StatusBadge>
    );
  if (v.status === "confirmed" && !past)
    return (
      <StatusBadge tone="success" icon={Check}>
        Dikonfirmasi pemilik
      </StatusBadge>
    );
  if (v.status === "completed" && v.stayConfirmed && v.stay)
    return (
      <StatusBadge tone="success" icon={Check}>
        Kamu tinggal di sini sejak {monthLabel(v.stay.from)}
      </StatusBadge>
    );
  if (v.status === "completed")
    return (
      <StatusBadge tone="neutral" icon={User}>
        Sudah dilihat
      </StatusBadge>
    );
  if (v.status === "no_show")
    return (
      <StatusBadge tone="danger" icon={X}>
        Ditandai nggak datang
      </StatusBadge>
    );
  if (v.status === "cancelled")
    return (
      <StatusBadge tone="neutral" icon={X}>
        Dibatalkan
      </StatusBadge>
    );
  // requested/confirmed whose time has passed before JOB-04 completed it
  return (
    <StatusBadge tone="neutral" icon={Info}>
      Waktunya sudah lewat
    </StatusBadge>
  );
}

function Card({ v, past, reviewed }: { v: Viewing; past: boolean; reviewed: boolean }) {
  const t = dateTile(v.start);
  const active = !past && (v.status === "requested" || v.status === "confirmed");
  return (
    <li className="bg-background flex flex-wrap items-center gap-4 rounded-lg border p-4 sm:flex-nowrap sm:gap-5 sm:p-5">
      <p
        className={`flex h-[88px] w-[72px] shrink-0 flex-col items-center justify-center rounded-[12px] ${past ? "bg-muted text-ink-soft" : "bg-brand-subtle text-primary"}`}
      >
        <span className="text-xs">{t.day}</span>
        <span className={`text-[28px] leading-8 font-bold ${past ? "" : "text-ink"}`}>
          {t.date}
        </span>
        <span className="text-ink-soft text-xs">{t.month}</span>
      </p>
      <span className="bg-placeholder hidden h-[72px] w-24 shrink-0 overflow-hidden rounded-md sm:block">
        {v.listing.coverPhotoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
          <img src={v.listing.coverPhotoUrl} alt="" className="size-full object-cover" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={`/kos/${v.listing.id}`} className="text-ink font-semibold hover:underline">
          {v.listing.kosName}
        </Link>
        <p className="text-ink-soft flex items-center gap-1.5 text-sm">
          <Clock size={16} aria-hidden />
          {dayTimeLabel(v.start)}
        </p>
        {v.listing.area && (
          <p className="text-ink-soft flex items-center gap-1.5 text-sm">
            <MapPin size={16} aria-hidden />
            {v.listing.area}
          </p>
        )}
        {badge(v, past)}
      </div>
      <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
        {active ? (
          <UpcomingActions
            viewingId={v.id}
            listingId={v.listing.id}
            status={v.status as "requested" | "confirmed"}
            proposal={v.pendingReschedule}
          />
        ) : v.status === "completed" && !reviewed ? (
          <Link href={`/akun/ulasan/tulis?viewing=${v.id}`} className={buttonVariants()}>
            <Pencil aria-hidden />
            Tulis ulasan
          </Link>
        ) : (
          <Link href={`/kos/${v.listing.id}`} className={ghost}>
            <CaretRight aria-hidden />
            Lihat kos lagi
          </Link>
        )}
      </div>
    </li>
  );
}

function Group({
  title,
  items,
  past = false,
  reviewed,
  empty,
}: {
  title: string;
  items: Viewing[];
  past?: boolean;
  reviewed: Set<string>;
  empty: string;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-ink text-xl leading-7 font-semibold">{title}</h2>
      {items.length ? (
        <ul className="flex flex-col gap-6">
          {items.map((v) => (
            <Card key={v.id} v={v} past={past} reviewed={reviewed.has(v.listing.id)} />
          ))}
        </ul>
      ) : (
        <p className="text-ink-soft text-sm">{empty}</p>
      )}
    </section>
  );
}

async function Viewings() {
  const caller = await requirePageCaller("/akun/viewing", "tenant");
  const [upcoming, past, reviews] = await Promise.all([
    myViewings(caller, "upcoming", 1, 50),
    myViewings(caller, "past", 1, 50),
    myReviews(caller, 1, 50),
  ]);
  // One review per tenant per listing (REV-02 409 ALREADY_REVIEWED).
  const reviewed = new Set(reviews.data.map((r) => r.listing.id));
  return (
    <>
      <Group
        title="Akan datang"
        items={upcoming.data}
        reviewed={reviewed}
        empty="Belum ada jadwal viewing. Ajukan dari halaman kos yang kamu minati."
      />
      <Group
        title="Selesai"
        items={past.data}
        past
        reviewed={reviewed}
        empty="Belum ada viewing yang selesai."
      />
    </>
  );
}

export default function Page() {
  return (
    <AccountShell active="/akun/viewing">
      <Suspense fallback={<PageLoader label="Memuat viewing…" />}>
        <Viewings />
      </Suspense>
    </AccountShell>
  );
}
