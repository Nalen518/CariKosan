"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Check, Plus, Star, Trash, User } from "@phosphor-icons/react";
import { Alert } from "@/components/alert";
import { ListingCard } from "@/components/listing-card";
import { LocationPickerLoader } from "@/components/location-picker-loader";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ApiProblem, apiGet, apiPost, apiSend } from "@/lib/api-client";
import {
  FACILITIES,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS_PER_LISTING,
  PHOTO_TYPES,
  type Facility,
  type FeeKey,
  type Gender,
  type HouseRules,
  type ListingInput,
  type OwnerListing,
} from "@/lib/contracts/listings";
import { FACILITY_LABELS, GENDER_LABELS, includedNote } from "@/lib/listing-labels";
import { monthlyTotal, rupiah, type FeeMode } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/client";

// Figma 26 Listing Editor. FR-OWN-01/02/03/04/06, FR-LST-02 (every fee has a mode). API OWN-02/03/04/05,
// OWN-07..10. Follows the API contract over Figma: contract fields (no "Lantai"/"Ukuran"), 20 photos
// max, and an edited active listing is hidden until approved (it does not keep the old price).

const card = "bg-background flex flex-col gap-4 rounded-lg border p-4 sm:p-6";
const title = "text-ink text-xl leading-7 font-semibold";
const box =
  "border-border-strong text-ink focus:border-ring h-11 w-full rounded-md border bg-white px-3 text-sm outline-none";
const chip =
  "border-border-strong bg-background text-ink has-checked:border-primary has-checked:bg-brand-subtle has-checked:text-primary has-focus-visible:ring-ring group flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium has-focus-visible:ring-2";

const FEES: { key: FeeKey; label: string; help: string }[] = [
  { key: "electricity", label: "Listrik", help: "Perkiraan kalau pakai token atau meteran." },
  { key: "water", label: "Air", help: "Biaya air tiap bulan." },
  { key: "wifi", label: "WiFi", help: "Biaya internet tiap bulan." },
  { key: "cleaning", label: "Kebersihan", help: "Iuran sampah dan bersih-bersih." },
];

/** Contract field → label for 422 field errors. */
const FIELD_LABELS: Record<string, string> = {
  kosName: "Nama kos",
  title: "Nama kamar",
  description: "Deskripsi",
  area: "Area",
  address: "Alamat",
  location: "Titik lokasi",
  gender: "Tipe kos",
  totalRooms: "Jumlah kamar",
  availableRooms: "Kamar kosong",
  price: "Harga",
  rules: "Aturan",
  photos: "Foto (minimal 3)",
  facilities: "Fasilitas",
};

type Form = {
  kosName: string;
  title: string;
  description: string;
  area: string;
  address: string;
  location: { lat: number; lng: number } | null;
  gender: Gender | "";
  totalRooms: string;
  availableRooms: string;
  rent: string;
  deposit: string;
  fees: Record<FeeKey, { mode: FeeMode; amount: string }>;
  facilities: Facility[];
  cookingAllowed: boolean;
  petsAllowed: boolean;
  curfew: string;
  guestPolicy: HouseRules["guestPolicy"] | "";
};

function fromListing(l: OwnerListing | null): Form {
  const fee = (k: FeeKey) => {
    const f = l?.price?.[k];
    return { mode: f?.mode ?? ("included" as FeeMode), amount: f ? String(f.amount) : "0" };
  };
  return {
    kosName: l?.kosName ?? "",
    title: l?.title ?? "",
    description: l?.description ?? "",
    area: l?.area ?? "",
    address: l?.address ?? "",
    location: l?.location ?? null,
    gender: l?.gender ?? "",
    totalRooms: l?.totalRooms != null ? String(l.totalRooms) : "",
    availableRooms: l?.availableRooms != null ? String(l.availableRooms) : "",
    rent: l?.price ? String(l.price.rent) : "",
    deposit: l?.price ? String(l.price.deposit) : "",
    fees: {
      electricity: fee("electricity"),
      water: fee("water"),
      wifi: fee("wifi"),
      cleaning: fee("cleaning"),
    },
    facilities: l?.facilities ?? [],
    cookingAllowed: l?.rules?.cookingAllowed ?? false,
    petsAllowed: l?.rules?.petsAllowed ?? false,
    curfew: l?.rules?.curfew ?? "",
    guestPolicy: l?.rules?.guestPolicy ?? "",
  };
}

const int = (s: string) => (s.trim() === "" ? undefined : Number(s));

/** Only filled-in fields are sent, so a draft can be saved step by step (FR-OWN-06). */
function toInput(f: Form): ListingInput {
  const input: ListingInput = {};
  if (f.kosName.trim()) input.kosName = f.kosName.trim();
  if (f.title.trim()) input.title = f.title.trim();
  if (f.description.trim()) input.description = f.description.trim();
  if (f.area) input.area = f.area;
  if (f.address.trim()) input.address = f.address.trim();
  if (f.location) input.location = f.location;
  if (f.gender) input.gender = f.gender;
  if (int(f.totalRooms) !== undefined) input.totalRooms = int(f.totalRooms);
  if (int(f.availableRooms) !== undefined) input.availableRooms = int(f.availableRooms);
  if (int(f.rent) !== undefined && int(f.deposit) !== undefined) {
    const fee = (k: FeeKey) => ({
      mode: f.fees[k].mode,
      amount: f.fees[k].mode === "included" ? 0 : (int(f.fees[k].amount) ?? 0),
    });
    input.price = {
      rent: int(f.rent)!,
      deposit: int(f.deposit)!,
      electricity: fee("electricity"),
      water: fee("water"),
      wifi: fee("wifi"),
      cleaning: fee("cleaning"),
    };
  }
  input.facilities = f.facilities;
  if (f.guestPolicy) {
    input.rules = {
      cookingAllowed: f.cookingAllowed,
      petsAllowed: f.petsAllowed,
      curfew: f.curfew || null,
      guestPolicy: f.guestPolicy,
    };
  }
  return input;
}

function problemText(err: unknown): string[] {
  if (!(err instanceof ApiProblem)) return ["Belum tersimpan. Coba lagi."];
  const p = err.problem;
  if (p.errors?.length) {
    return p.errors.map((e) => {
      const key = e.field.split(".")[0]!;
      return `${FIELD_LABELS[key] ?? e.field}: ${e.message}`;
    });
  }
  if (p.code === "NOT_ELIGIBLE") return ["Masih ada yang belum lengkap sebelum bisa dikirim."];
  if (p.code === "INVALID_STATE") return ["Status listing ini nggak bisa diubah dari sini."];
  return ["Belum tersimpan. Coba lagi."];
}

export function ListingEditor({
  initial,
  areas,
}: {
  initial: OwnerListing | null;
  areas: string[];
}) {
  const router = useRouter();
  const [listing, setListing] = useState(initial);
  const [form, setForm] = useState(() => fromListing(initial));
  const [busy, setBusy] = useState<null | "save" | "submit">(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(null);
  };

  const rent = int(form.rent) ?? 0;
  const total = monthlyTotal(
    rent,
    FEES.map(({ key }) => ({
      mode: form.fees[key].mode,
      amount: form.fees[key].mode === "included" ? 0 : (int(form.fees[key].amount) ?? 0),
    })),
  );
  const status = listing?.status ?? "draft";
  const canSubmit = status === "draft" || status === "rejected";

  async function save(andSubmit: boolean) {
    setBusy(andSubmit ? "submit" : "save");
    setErrors([]);
    setSaved(null);
    try {
      const input = toInput(form);
      let current = listing
        ? await apiSend<OwnerListing>("PATCH", `/listings/${listing.id}`, input)
        : await apiPost<OwnerListing>("/listings", input);
      if (!listing) router.replace(`/pemilik/listing/edit?id=${current.id}`, { scroll: false });
      if (andSubmit) current = await apiPost<OwnerListing>(`/listings/${current.id}/submit`);
      setListing(current);
      setSaved(
        andSubmit
          ? "Terkirim ke tim. Kami kabari setelah dicek."
          : current.status === "pending_review" && status === "active"
            ? "Tersimpan. Perubahan ini dicek tim dulu sebelum tampil lagi."
            : "Tersimpan sebagai draf.",
      );
      router.refresh();
    } catch (err) {
      setErrors(problemText(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="page-title">
          {listing ? `Edit ${listing.title ?? listing.kosName ?? "kamar"}` : "Tambah kamar"}
        </h1>
        {listing && (
          <StatusBadge tone={status === "active" ? "success" : "neutral"} icon={Check}>
            {
              {
                draft: "Draf",
                pending_review: "Menunggu dicek",
                active: "Aktif",
                inactive: "Nonaktif",
                rejected: "Ditolak",
              }[status]
            }
          </StatusBadge>
        )}
      </div>
      {listing?.status === "rejected" && listing.moderationNote && (
        <Alert tone="warning" title="Ditolak tim">
          {listing.moderationNote}
        </Alert>
      )}

      <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <section className={card}>
            <h2 className={title}>1. Info kamar</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nama kos">
                <input
                  value={form.kosName}
                  onChange={(e) => set("kosName", e.target.value)}
                  maxLength={120}
                  className={box}
                />
              </Field>
              <Field label="Nama kamar">
                <input
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  maxLength={160}
                  placeholder="Kamar AC, KM dalam"
                  className={box}
                />
              </Field>
              <Field label="Area">
                <select
                  value={form.area}
                  onChange={(e) => set("area", e.target.value)}
                  className={box}
                >
                  <option value="">Pilih area</option>
                  {areas.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </Field>
              <Field label="Alamat">
                <input
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  maxLength={300}
                  className={box}
                />
              </Field>
              <Field label="Jumlah kamar">
                <input
                  type="number"
                  min={1}
                  value={form.totalRooms}
                  onChange={(e) => set("totalRooms", e.target.value)}
                  className={box}
                />
              </Field>
              <Field label="Kamar kosong">
                <input
                  type="number"
                  min={0}
                  value={form.availableRooms}
                  onChange={(e) => set("availableRooms", e.target.value)}
                  className={box}
                />
              </Field>
            </div>
            <Field label="Deskripsi">
              <textarea
                rows={3}
                maxLength={5000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                className={`${box} h-auto resize-none py-2.5`}
              />
            </Field>
            <fieldset>
              <legend className="text-ink mb-2 text-sm font-medium">Tipe kos</legend>
              <div className="flex gap-2">
                {(["putri", "putra", "campur"] as const).map((g) => (
                  <label key={g} className={chip}>
                    <input
                      type="radio"
                      name="gender"
                      checked={form.gender === g}
                      onChange={() => set("gender", g)}
                      className="sr-only"
                    />
                    <Check size={16} aria-hidden className="hidden group-has-checked:block" />
                    {GENDER_LABELS[g].replace("Kos ", "")}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-col gap-2">
              <p className="text-ink text-sm font-medium">Titik lokasi</p>
              <div className="h-56">
                <LocationPickerLoader value={form.location} onChange={(p) => set("location", p)} />
              </div>
              <p className="text-muted-foreground text-xs">
                {form.location
                  ? `Ditandai di ${form.location.lat}, ${form.location.lng}. Klik lagi untuk memindah.`
                  : "Klik peta di lokasi kos kamu."}
              </p>
            </div>
          </section>

          <PhotoSection listing={listing} onChange={setListing} />

          <section className={card}>
            <h2 className={title}>3. Harga per bulan, all-in</h2>
            <p className="text-ink-soft text-sm">
              Semua biaya rutin wajib ditulis. Biaya yang nggak ditulis nggak boleh ditagih.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Sewa kamar (Rp)">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={form.rent}
                  onChange={(e) => set("rent", e.target.value)}
                  className={box}
                />
              </Field>
              <Field label="Deposit, sekali bayar (Rp)">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.deposit}
                  onChange={(e) => set("deposit", e.target.value)}
                  className={box}
                />
              </Field>
              {FEES.map((f) => (
                <fieldset key={f.key} className="flex flex-col gap-2">
                  <legend className="text-ink mb-2 text-sm font-medium">{f.label}</legend>
                  <div className="flex gap-2">
                    <select
                      aria-label={`Cara bayar ${f.label}`}
                      value={form.fees[f.key].mode}
                      onChange={(e) =>
                        set("fees", {
                          ...form.fees,
                          [f.key]: { ...form.fees[f.key], mode: e.target.value as FeeMode },
                        })
                      }
                      className={box}
                    >
                      <option value="included">Termasuk sewa</option>
                      <option value="fixed">Tetap</option>
                      <option value="estimate">Perkiraan</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={`Biaya ${f.label} dalam rupiah`}
                      disabled={form.fees[f.key].mode === "included"}
                      value={form.fees[f.key].mode === "included" ? "0" : form.fees[f.key].amount}
                      onChange={(e) =>
                        set("fees", {
                          ...form.fees,
                          [f.key]: { ...form.fees[f.key], amount: e.target.value },
                        })
                      }
                      className={`${box} disabled:bg-muted`}
                    />
                  </div>
                  <p className="text-muted-foreground text-xs">{f.help}</p>
                </fieldset>
              ))}
            </div>
            <p className="bg-cream flex items-center justify-between rounded-[12px] p-4">
              <span className="text-ink text-sm font-semibold">Total yang dilihat penyewa</span>
              <span className="text-primary text-lg font-bold">{rupiah(total)} /bulan</span>
            </p>
          </section>

          <section className={card}>
            <h2 className={title}>4. Fasilitas dan aturan</h2>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Fasilitas</legend>
              {FACILITIES.map((value) => (
                <label key={value} className={chip}>
                  <input
                    type="checkbox"
                    checked={form.facilities.includes(value)}
                    onChange={(e) =>
                      set(
                        "facilities",
                        e.target.checked
                          ? [...form.facilities, value]
                          : form.facilities.filter((x) => x !== value),
                      )
                    }
                    className="sr-only"
                  />
                  <Check size={16} aria-hidden className="hidden group-has-checked:block" />
                  {FACILITY_LABELS[value]}
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Aturan</legend>
              <label className={chip}>
                <input
                  type="checkbox"
                  checked={form.cookingAllowed}
                  onChange={(e) => set("cookingAllowed", e.target.checked)}
                  className="sr-only"
                />
                <Check size={16} aria-hidden className="hidden group-has-checked:block" />
                Boleh masak
              </label>
              <label className={chip}>
                <input
                  type="checkbox"
                  checked={form.petsAllowed}
                  onChange={(e) => set("petsAllowed", e.target.checked)}
                  className="sr-only"
                />
                <Check size={16} aria-hidden className="hidden group-has-checked:block" />
                Boleh bawa hewan
              </label>
            </fieldset>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Jam malam (kosongkan kalau bebas)">
                <input
                  type="time"
                  value={form.curfew}
                  onChange={(e) => set("curfew", e.target.value)}
                  className={box}
                />
              </Field>
              <Field label="Tamu menginap">
                <select
                  value={form.guestPolicy}
                  onChange={(e) => set("guestPolicy", e.target.value as Form["guestPolicy"])}
                  className={box}
                >
                  <option value="">Pilih</option>
                  <option value="none">Nggak boleh</option>
                  <option value="same_gender_only">Sesama jenis saja</option>
                  <option value="any">Boleh</option>
                </select>
              </Field>
            </div>
          </section>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:sticky lg:top-6 lg:w-[320px]">
          <p className="text-ink-soft text-sm">Pratinjau</p>
          <ListingCard
            id={listing?.id ?? "baru"}
            name={form.kosName || "Nama kos"}
            kind={form.gender ? GENDER_LABELS[form.gender] : "Tipe kos"}
            location={form.area || "Area"}
            facilities={form.facilities
              .slice(0, 3)
              .map((f) => FACILITY_LABELS[f])
              .join(", ")}
            rating={null}
            reviewCount={0}
            monthlyTotal={total}
            includedNote={includedNote(
              FEES.filter((f) => form.fees[f.key].mode === "included").map((f) => f.key),
            )}
            coverPhotoUrl={listing?.photos[0]?.url ?? null}
            verified={listing?.ownerVerified ?? false}
          />
          {status === "active" && (
            <Alert tone="warning" title="Perubahan dicek tim dulu">
              Selama dicek, kamar ini disembunyikan dari pencarian. Mengubah jumlah kamar kosong
              saja nggak perlu dicek.
            </Alert>
          )}
          {errors.length > 0 && (
            <Alert tone="warning" title="Belum berhasil" role="alert">
              {errors.join(" · ")}
            </Alert>
          )}
          {saved && (
            <p role="status" className="text-success text-sm">
              {saved}
            </p>
          )}
          {canSubmit && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => save(true)}
              className={buttonVariants({ size: "lg" })}
            >
              {busy === "submit" ? "Mengirim…" : "Simpan dan kirim ke tim"}
            </button>
          )}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => save(false)}
            className={buttonVariants({ variant: canSubmit ? "outline" : "default", size: "lg" })}
          >
            {busy === "save" ? "Menyimpan…" : canSubmit ? "Simpan draf" : "Simpan"}
          </button>
          <Link
            href="/pemilik/listing"
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Kembali ke Kos saya
          </Link>
        </aside>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="text-ink flex flex-col gap-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

/** OWN-07/08 upload (straight to Storage with a signed URL, §1.2), OWN-09 cover, OWN-10 delete. */
function PhotoSection({
  listing,
  onChange,
}: {
  listing: OwnerListing | null;
  onChange: (l: OwnerListing) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = listing?.photos ?? [];

  const reload = async (id: string) => onChange(await apiGet<OwnerListing>(`/listings/${id}/edit`));

  async function upload(files: FileList) {
    if (!listing) return;
    const list = [...files];
    const bad = list.find((f) => !(f.type in PHOTO_TYPES) || f.size > MAX_PHOTO_BYTES);
    if (bad) return setError("Foto harus JPG, PNG atau WebP, maksimal 5 MB per foto.");
    if (photos.length + list.length > MAX_PHOTOS_PER_LISTING)
      return setError(`Maksimal ${MAX_PHOTOS_PER_LISTING} foto.`);
    setBusy(true);
    setError(null);
    try {
      const paths: string[] = [];
      for (let i = 0; i < list.length; i += 10) {
        const batch = list.slice(i, i + 10);
        const { uploads } = await apiPost<{ uploads: { path: string; token: string }[] }>(
          `/listings/${listing.id}/photos/upload-urls`,
          { files: batch.map((f) => ({ contentType: f.type, sizeBytes: f.size })) },
        );
        const storage = createClient().storage.from("listing-photos");
        for (const [j, u] of uploads.entries()) {
          const { error: e } = await storage.uploadToSignedUrl(u.path, u.token, batch[j]!, {
            contentType: batch[j]!.type,
          });
          if (e) throw e;
          paths.push(u.path);
        }
      }
      await apiPost(`/listings/${listing.id}/photos`, { paths });
      await reload(listing.id);
    } catch {
      setError("Foto belum terunggah. Coba lagi.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function run(fn: () => Promise<unknown>) {
    if (!listing) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await reload(listing.id);
    } catch {
      setError("Belum berhasil. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={title}>2. Foto</h2>
        <span className="text-muted-foreground text-xs">
          {photos.length} dari {MAX_PHOTOS_PER_LISTING} foto, minimal 3
        </span>
      </div>
      {!listing ? (
        <p className="text-ink-soft text-sm">
          Simpan draf dulu, setelah itu kamu bisa upload foto.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2.5" aria-busy={busy}>
          {photos.map((p, i) => (
            <li key={p.id} className="flex w-[118px] flex-col gap-1.5">
              <span className="bg-placeholder relative block h-24 overflow-hidden rounded-md">
                {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URL */}
                <img src={p.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                {i === 0 && (
                  <span className="bg-muted text-ink-soft absolute top-2 left-2 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                    <User size={14} aria-hidden />
                    Sampul
                  </span>
                )}
              </span>
              {!p.approved && <span className="text-sogan text-xs">Menunggu dicek</span>}
              <div className="flex gap-1">
                {i > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Jadikan foto ${i + 1} sampul`}
                    onClick={() =>
                      run(() =>
                        apiSend("PATCH", `/listings/${listing.id}/photos/order`, {
                          photoIds: [p.id, ...photos.filter((x) => x.id !== p.id).map((x) => x.id)],
                        }),
                      )
                    }
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    <Star aria-hidden />
                    Sampul
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Hapus foto ${i + 1}`}
                  onClick={() =>
                    run(() => apiSend("DELETE", `/listings/${listing.id}/photos/${p.id}`))
                  }
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <Trash aria-hidden />
                </button>
              </div>
            </li>
          ))}
          {photos.length < MAX_PHOTOS_PER_LISTING && (
            <li>
              <label className="border-border-strong text-muted-foreground has-focus-visible:ring-ring flex h-24 w-[118px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs has-focus-visible:ring-2">
                <Plus size={20} aria-hidden />
                {busy ? "Mengunggah…" : "Tambah foto"}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={busy}
                  onChange={(e) => e.target.files?.length && upload(e.target.files)}
                  className="sr-only"
                />
              </label>
            </li>
          )}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sogan text-xs">
          {error}
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        Pakai foto terbaru, maksimal 5 MB per foto. Foto dari internet bikin listing ditolak.
        {listing?.status === "active" && " Menambah atau menghapus foto bikin listing dicek ulang."}
      </p>
    </section>
  );
}
