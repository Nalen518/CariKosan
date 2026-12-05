import type { Metadata } from "next";
import { Alert } from "@/components/alert";
import Link from "next/link";
import { Suspense } from "react";
import { Check, Info, Pencil, Plus, Upload, User, X } from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { ListingStatus, OwnerListing } from "@/lib/contracts/listings";
import { dayTimeLabel, wibDatePlus } from "@/lib/format-date";
import { rupiah } from "@/lib/pricing";
import { requirePageCaller } from "@/lib/server/page-auth";
import { inbox } from "@/lib/server/services/inquiries";
import { listOwnListings } from "@/lib/server/services/owner-listings";
import { verificationStatus } from "@/lib/server/services/verification";
import { ownerCalendar } from "@/lib/server/services/viewings";
import { StatusToggle } from "./status-toggle";
import { PageLoader } from "@/components/page-loader";

// Figma 07 Owner Listings. FR-OWN-03 ("Pending Review"), FR-OWN-04 (re-moderation note),
// FR-OWN-05 (activate/deactivate + rejection note), FR-VER-09 (status banner).
// API OWN-01, OWN-06, VER-03, INQ-02 and VW-04 (stats). One listing = one room type (SRD §6.1), so
// each Figma "Kamar" row is a listing.
export const metadata: Metadata = { title: "Kos Saya" };

const badge: Record<ListingStatus, React.ReactNode> = {
  active: (
    <StatusBadge tone="success" icon={Check}>
      Aktif
    </StatusBadge>
  ),
  pending_review: (
    <StatusBadge tone="pending" icon={Info}>
      Menunggu dicek
    </StatusBadge>
  ),
  rejected: (
    <StatusBadge tone="danger" icon={X}>
      Ditolak
    </StatusBadge>
  ),
  inactive: (
    <StatusBadge tone="neutral" icon={User}>
      Nonaktif
    </StatusBadge>
  ),
  draft: (
    <StatusBadge tone="neutral" icon={Pencil}>
      Draf
    </StatusBadge>
  ),
};

function note(l: OwnerListing): string | null {
  if (l.status === "rejected" || l.moderationNote) return l.moderationNote;
  if (l.status === "pending_review") return "Disembunyikan dari pencarian sampai dicek tim";
  if (l.status === "draft") return "Belum dikirim ke tim";
  if (l.status === "inactive") return "Nggak tampil di pencarian";
  return `${l.availableRooms ?? 0} dari ${l.totalRooms ?? 0} kamar kosong`;
}

function VerificationBanner({ status }: { status: string }) {
  if (status === "approved") return null;
  if (status === "pending_review")
    return (
      <Alert tone="warning" title="Verifikasi KTP kamu lagi dicek">
        Badge Terverifikasi muncul otomatis di semua kamar setelah disetujui. Biasanya 1 sampai 2
        hari kerja.
      </Alert>
    );
  return (
    <Alert
      tone="info"
      title={status === "rejected" ? "Verifikasi KTP ditolak" : "Kos kamu belum terverifikasi"}
    >
      <Link href="/pemilik/verifikasi" className="underline">
        {status === "rejected" ? "Lihat alasannya dan kirim ulang" : "Verifikasi KTP sekali saja"}
      </Link>{" "}
      biar kos kamu dapat badge Terverifikasi.
    </Alert>
  );
}

async function Listings() {
  const caller = await requirePageCaller("/pemilik/listing", "owner");
  const [listings, verification, threads, calendar] = await Promise.all([
    listOwnListings(caller, 1, 50),
    verificationStatus(caller),
    inbox(caller, 1, 50),
    ownerCalendar(caller, wibDatePlus(0), wibDatePlus(6)),
  ]);
  const all = listings.data;
  const active = all.filter((l) => l.status === "active").length;
  const unread = threads.data.reduce((n, t) => n + t.unreadCount, 0);
  const week = calendar.data.filter((v) => v.status === "requested" || v.status === "confirmed");
  const stats = [
    { label: "Kamar aktif", value: `${active} dari ${all.length}`, note: "Tampil di pencarian" },
    {
      label: "Pesan belum dibaca",
      value: String(unread),
      note: unread ? "Balas dari menu Pesan masuk" : "Semua sudah dibaca",
    },
    {
      label: "Viewing 7 hari ke depan",
      value: String(week.length),
      note: week.length
        ? week
            .slice(0, 2)
            .map((v) => dayTimeLabel(v.start))
            .join(" dan ")
        : "Belum ada jadwal",
    },
  ];

  return (
    <>
      <VerificationBanner status={verification.status} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="bg-background flex flex-col gap-1.5 rounded-lg border p-5">
            <p className="text-ink-soft text-sm">{s.label}</p>
            <p className="text-ink text-[28px] leading-9 font-bold">{s.value}</p>
            <p className="text-muted-foreground text-xs">{s.note}</p>
          </div>
        ))}
      </div>

      {all.length === 0 ? (
        <div className="bg-background flex flex-col items-center gap-3 rounded-lg border px-6 py-16 text-center">
          <p className="text-ink font-semibold">Belum ada kamar</p>
          <p className="text-ink-soft text-sm">
            Pasang kamar pertamamu. Simpan sebagai draf dulu, lalu kirim ke tim buat dicek.
          </p>
          <Link href="/pemilik/listing/edit" className={buttonVariants()}>
            <Plus aria-hidden />
            Tambah kamar
          </Link>
        </div>
      ) : (
        <div className="bg-background overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="bg-cream text-muted-foreground text-xs">
              <tr>
                <th scope="col" className="w-[340px] py-3 pl-5 font-medium">
                  Kamar
                </th>
                <th scope="col" className="w-[150px] py-3 font-medium">
                  Harga all-in
                </th>
                <th scope="col" className="w-[250px] py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="py-3 pr-5">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t">
              {all.map((l) => {
                const name = l.title ?? l.kosName ?? "Draf tanpa nama";
                const line = note(l);
                return (
                  <tr key={l.id}>
                    <td className="py-3.5 pl-5">
                      <div className="flex items-center gap-3">
                        <span className="bg-placeholder h-11 w-14 shrink-0 overflow-hidden rounded-[8px]">
                          {l.coverPhotoUrl && (
                            // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL
                            <img src={l.coverPhotoUrl} alt="" className="size-full object-cover" />
                          )}
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-ink text-sm font-semibold">{name}</span>
                          <span className="text-ink-soft text-xs">
                            {[l.kosName, l.area].filter(Boolean).join(", ")}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="text-ink text-sm font-semibold">
                      {l.price ? rupiah(l.price.monthlyTotal) : "–"}
                    </td>
                    <td>
                      <div className="flex flex-col gap-1">
                        {badge[l.status]}
                        {line && (
                          <span
                            className={`text-xs ${l.status === "rejected" ? "text-danger-text" : "text-muted-foreground"}`}
                          >
                            {line}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="pr-5">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/pemilik/listing/edit?id=${l.id}`}
                          className={buttonVariants({ variant: "outline" })}
                        >
                          {l.status === "rejected" ? (
                            <Upload aria-hidden />
                          ) : (
                            <Pencil aria-hidden />
                          )}
                          {l.status === "rejected"
                            ? "Perbaiki"
                            : l.status === "draft"
                              ? "Lanjutkan"
                              : "Edit"}
                          <span className="sr-only"> {name}</span>
                        </Link>
                        {(l.status === "active" || l.status === "inactive") && (
                          <StatusToggle listingId={l.id} status={l.status} name={name} />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/listing">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="page-title">Kos saya</h1>
          <p className="text-ink-soft text-sm">Satu baris = satu tipe kamar.</p>
        </div>
        <Link href="/pemilik/listing/edit" className={buttonVariants({ size: "lg" })}>
          <Plus aria-hidden />
          Tambah kamar
        </Link>
      </div>
      <Suspense fallback={<PageLoader label="Memuat kos…" />}>
        <Listings />
      </Suspense>
    </ConsoleShell>
  );
}
