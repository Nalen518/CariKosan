import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  Info,
  Pencil,
  Plus,
  Upload,
  User,
  Warning,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { rupiah } from "@/components/listing-card";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 07 Owner Listings. FR-OWN-03 ("Pending Review"), FR-OWN-04 (re-moderation note),
// FR-OWN-05 (activate/deactivate + rejection note), FR-VER-09 (status banner). API OWN-01, OWN-06.
// Mockup: Figma rooms; Edit / Tambah kamar open the Listing Editor (Figma 26).
export const metadata: Metadata = { title: "Kos Saya" };

const units = [
  {
    name: "Kamar 1",
    detail: "Lantai 1, kamar mandi dalam",
    price: 1450000,
    status: "active",
    note: "Dilihat 48 kali minggu ini",
  },
  {
    name: "Kamar 2",
    detail: "Lantai 1, kamar mandi dalam",
    price: 1450000,
    status: "active",
    note: "Dilihat 31 kali minggu ini",
  },
  {
    name: "Kamar 5",
    detail: "Lantai 2, kamar mandi luar",
    price: 1250000,
    status: "pending",
    note: "Harga baru diubah, dicek tim dulu",
  },
  {
    name: "Kamar 6",
    detail: "Lantai 2, kamar mandi luar",
    price: 1250000,
    status: "rejected",
    note: "Foto kamar kurang jelas. Upload ulang ya.",
  },
  {
    name: "Kamar 3",
    detail: "Lantai 1, kamar mandi dalam",
    price: 1450000,
    status: "inactive",
    note: "Sedang ditempati sampai Jun 2027",
  },
] as const;

const badge = {
  active: (
    <StatusBadge tone="success" icon={Check}>
      Aktif
    </StatusBadge>
  ),
  pending: (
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
};

const stats = [
  { label: "Kamar aktif", value: "4 dari 6", note: "2 sedang terisi atau dicek" },
  { label: "Pesan belum dibalas", value: "3", note: "Paling lama 5 jam lalu" },
  { label: "Viewing minggu ini", value: "2", note: "Selasa 10.00 dan Kamis 15.00" },
];

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/listing">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">Kos saya</h1>
          <p className="text-ink-soft text-sm">Kos Melati Sagan, Jl. Sagan Kidul</p>
        </div>
        <Link href="/pemilik/listing/edit" className={buttonVariants({ size: "lg" })}>
          <Plus aria-hidden />
          Tambah kamar
        </Link>
      </div>

      <div className="bg-sogan-subtle flex gap-3 rounded-md px-4 py-3 text-sm">
        <Warning size={20} className="text-sogan shrink-0" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <p className="text-ink font-semibold">Verifikasi KTP kamu lagi dicek</p>
          <p className="text-ink-soft">
            Badge Terverifikasi muncul otomatis di semua kamar setelah disetujui. Biasanya 1 sampai
            2 hari kerja.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-background flex flex-col gap-1.5 rounded-lg border p-5">
            <p className="text-ink-soft text-sm">{s.label}</p>
            <p className="text-ink text-[28px] leading-9 font-bold">{s.value}</p>
            <p className="text-muted-foreground text-xs">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="bg-background overflow-hidden rounded-lg border">
        <table className="w-full border-collapse text-left">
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
            {units.map((u) => (
              <tr key={u.name}>
                <td className="py-3.5 pl-5">
                  <div className="flex items-center gap-3">
                    <span className="bg-placeholder h-11 w-14 rounded-[8px]" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-ink text-sm font-semibold">{u.name}</span>
                      <span className="text-ink-soft text-xs">{u.detail}</span>
                    </div>
                  </div>
                </td>
                <td className="text-ink text-sm font-semibold">{rupiah(u.price)}</td>
                <td>
                  <div className="flex flex-col gap-1">
                    {badge[u.status]}
                    <span
                      className={`text-xs ${u.status === "rejected" ? "text-danger-text" : "text-muted-foreground"}`}
                    >
                      {u.note}
                    </span>
                  </div>
                </td>
                <td className="pr-5">
                  <div className="flex justify-end gap-1">
                    {u.status === "rejected" ? (
                      <Link
                        href="/pemilik/listing/edit"
                        className={buttonVariants({ variant: "outline" })}
                      >
                        <Upload aria-hidden />
                        Upload ulang
                      </Link>
                    ) : (
                      <Link
                        href="/pemilik/listing/edit"
                        className={buttonVariants({ variant: "outline" })}
                      >
                        <Pencil aria-hidden />
                        Edit
                        <span className="sr-only"> {u.name}</span>
                      </Link>
                    )}
                    <button type="button" className={buttonVariants({ variant: "ghost" })}>
                      {u.status === "inactive" ? "Aktifkan" : "Nonaktifkan"}
                      <span className="sr-only"> {u.name}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ConsoleShell>
  );
}
