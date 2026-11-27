import type { Metadata } from "next";
import Link from "next/link";
import { Check, Plus, User, Warning } from "@phosphor-icons/react/dist/ssr";
import { ConsoleShell } from "@/components/console-shell";
import { ListingCard, rupiah } from "@/components/listing-card";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";

// Figma 26 Listing Editor. FR-OWN-01/02/03/04/06, FR-LST-02 (every fee has a mode). API OWN-02/04/05,
// OWN-07..10. Follows the API contract over Figma: contract fields (no "Lantai"/"Ukuran"), 20 photos max,
// and an edited active listing is hidden until approved (it does not keep the old price).
// shortcut: one sample listing; the total is not recalculated on typing until the form is wired.
export const metadata: Metadata = { title: "Edit Kamar" };

const card = "bg-background flex flex-col gap-4 rounded-lg border p-6";
const title = "text-ink text-xl leading-7 font-semibold";
const box =
  "border-border-strong text-ink focus:border-ring h-11 w-full rounded-md border bg-white px-3 text-sm outline-none";
const chip =
  "border-border-strong bg-background text-ink has-checked:border-primary has-checked:bg-brand-subtle has-checked:text-primary has-focus-visible:ring-ring group flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium has-focus-visible:ring-2";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="text-ink flex flex-col gap-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function Choice({
  type,
  name,
  value,
  label,
  checked,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className={chip}>
      <input type={type} name={name} value={value} defaultChecked={checked} className="sr-only" />
      <Check size={16} aria-hidden className="hidden group-has-checked:block" />
      {label}
    </label>
  );
}

const photos = ["Tampak depan", "Dalam kamar", "Kamar mandi", "Dapur"];

const fees = [
  {
    name: "electricity",
    label: "Listrik",
    mode: "estimate",
    amount: 150000,
    help: "Perkiraan kalau pakai token atau meteran.",
  },
  { name: "water", label: "Air", mode: "fixed", amount: 50000, help: "Biaya air tiap bulan." },
  { name: "wifi", label: "WiFi", mode: "fixed", amount: 50000, help: "Biaya internet tiap bulan." },
  {
    name: "cleaning",
    label: "Kebersihan",
    mode: "included",
    amount: 0,
    help: "Iuran sampah dan bersih-bersih.",
  },
];
const rent = 1000000;
const total = fees.reduce((sum, f) => sum + (f.mode === "included" ? 0 : f.amount), rent); // BR-01

const facilities = [
  ["ac", "AC"],
  ["wifi", "WiFi"],
  ["kamar_mandi_dalam", "Kamar mandi dalam"],
  ["water_heater", "Water heater"],
  ["kasur", "Kasur"],
  ["lemari", "Lemari"],
  ["meja", "Meja"],
  ["dapur", "Dapur"],
  ["parkir_motor", "Parkir motor"],
  ["parkir_mobil", "Parkir mobil"],
  ["laundry", "Laundry"],
  ["cctv", "CCTV"],
];
const picked = ["wifi", "kasur", "lemari", "dapur", "parkir_motor"];

export default function Page() {
  return (
    <ConsoleShell console="owner" active="/pemilik/listing">
      <Link
        href="/pemilik/listing"
        className={`${buttonVariants({ variant: "ghost" })} self-start`}
      >
        Kos saya
      </Link>
      <div className="flex items-center gap-3">
        <h1 className="text-ink text-4xl leading-11 font-bold tracking-[-0.5px]">Edit Kamar 5</h1>
        <StatusBadge tone="success" icon={Check}>
          Aktif
        </StatusBadge>
      </div>

      <div className="flex items-start gap-6">
        <div className="flex flex-1 flex-col gap-5">
          <section className={card}>
            <h2 className={title}>1. Info kamar</h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nama kos">
                <input name="kosName" defaultValue="Kos Melati Sagan" className={box} />
              </Field>
              <Field label="Nama kamar">
                <input name="title" defaultValue="Kamar 5" className={box} />
              </Field>
              <Field label="Area">
                <select name="area" defaultValue="Sagan" className={box}>
                  <option>Sagan</option>
                  <option>Pogung</option>
                  <option>Karangwuni</option>
                </select>
              </Field>
              <Field label="Alamat">
                <input name="address" defaultValue="Jl. Sagan Kidul" className={box} />
              </Field>
              <Field label="Jumlah kamar">
                <input name="totalRooms" type="number" min={1} defaultValue={6} className={box} />
              </Field>
              <Field label="Kamar kosong">
                <input
                  name="availableRooms"
                  type="number"
                  min={0}
                  max={6}
                  defaultValue={2}
                  className={box}
                />
              </Field>
            </div>
            <Field label="Deskripsi">
              <textarea
                name="description"
                rows={3}
                defaultValue="Kamar lantai 2 dengan kamar mandi luar, dekat FT UGM."
                className={`${box} h-auto resize-none py-2.5`}
              />
            </Field>
            <fieldset>
              <legend className="text-ink mb-2 text-sm font-medium">Tipe kos</legend>
              <div className="flex gap-2">
                <Choice type="radio" name="gender" value="putri" label="Putri" checked />
                <Choice type="radio" name="gender" value="putra" label="Putra" />
                <Choice type="radio" name="gender" value="campur" label="Campur" />
              </div>
            </fieldset>
            <div className="flex flex-col gap-2">
              <p className="text-ink text-sm font-medium">Titik lokasi</p>
              {/* Map stays blank in the mockup phase */}
              <div
                role="img"
                aria-label="Peta (belum tersedia)"
                className="bg-placeholder h-40 rounded-[12px]"
              />
            </div>
          </section>

          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className={title}>2. Foto</h2>
              <span className="text-muted-foreground text-xs">4 dari 20 foto, minimal 3</span>
            </div>
            <ul className="flex flex-wrap gap-2.5">
              {photos.map((p, i) => (
                <li key={p} className="flex flex-col gap-2">
                  <span className="bg-placeholder relative block h-24 w-[118px] rounded-md">
                    {i === 0 && (
                      <span className="bg-muted text-ink-soft absolute top-2 left-2 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
                        <User size={14} aria-hidden />
                        Sampul
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground text-xs">{p}</span>
                </li>
              ))}
              <li>
                <label className="border-border-strong text-muted-foreground has-focus-visible:ring-ring flex h-24 w-[118px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs has-focus-visible:ring-2">
                  <Plus size={20} aria-hidden />
                  Tambah foto
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                  />
                </label>
              </li>
            </ul>
            <p className="text-muted-foreground text-xs">
              Pakai foto terbaru, maksimal 5 MB per foto. Foto dari internet bikin listing ditolak.
            </p>
          </section>

          <section className={card}>
            <h2 className={title}>3. Harga per bulan, all-in</h2>
            <p className="text-ink-soft text-sm">
              Semua biaya rutin wajib ditulis. Biaya yang nggak ditulis nggak boleh ditagih.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Sewa kamar (Rp)">
                <input
                  name="rent"
                  type="number"
                  min={1}
                  step={1}
                  defaultValue={rent}
                  className={box}
                />
              </Field>
              <Field label="Deposit, sekali bayar (Rp)">
                <input
                  name="deposit"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={1000000}
                  className={box}
                />
              </Field>
              {fees.map((f) => (
                <fieldset key={f.name} className="flex flex-col gap-2">
                  <legend className="text-ink mb-2 text-sm font-medium">{f.label}</legend>
                  <div className="flex gap-2">
                    <select
                      name={`${f.name}Mode`}
                      aria-label={`Cara bayar ${f.label}`}
                      defaultValue={f.mode}
                      className={box}
                    >
                      <option value="included">Termasuk sewa</option>
                      <option value="fixed">Tetap</option>
                      <option value="estimate">Perkiraan</option>
                    </select>
                    <input
                      name={`${f.name}Amount`}
                      type="number"
                      min={0}
                      step={1}
                      aria-label={`Biaya ${f.label} dalam rupiah`}
                      defaultValue={f.amount}
                      className={box}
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
              {facilities.map(([value, label]) => (
                <Choice
                  key={value}
                  type="checkbox"
                  name="facilities"
                  value={value}
                  label={label}
                  checked={picked.includes(value)}
                />
              ))}
            </fieldset>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Aturan</legend>
              <Choice
                type="checkbox"
                name="cookingAllowed"
                value="true"
                label="Boleh masak"
                checked
              />
              <Choice type="checkbox" name="petsAllowed" value="true" label="Boleh bawa hewan" />
            </fieldset>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Jam malam (kosongkan kalau bebas)">
                <input name="curfew" type="time" defaultValue="22:00" className={box} />
              </Field>
              <Field label="Tamu menginap">
                <select name="guestPolicy" defaultValue="same_gender_only" className={box}>
                  <option value="none">Nggak boleh</option>
                  <option value="same_gender_only">Sesama jenis saja</option>
                  <option value="any">Boleh</option>
                </select>
              </Field>
            </div>
          </section>
        </div>

        <aside className="flex w-[320px] shrink-0 flex-col gap-4">
          <p className="text-ink-soft text-sm">Pratinjau</p>
          <ListingCard
            id="kos-melati-sagan"
            name="Kos Melati Sagan, Kamar 5"
            kind="Kos Putri"
            location="Sagan, 1,2 km dari FT UGM"
            facilities="WiFi, dapur, parkir motor"
            rating={4.7}
            reviewCount={18}
            monthlyTotal={total}
            includedNote="Total sudah termasuk semua biaya"
          />
          <div className="bg-sogan-subtle flex gap-3 rounded-md px-4 py-3 text-sm">
            <Warning size={20} className="text-sogan shrink-0" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <p className="text-ink font-semibold">Perubahan dicek tim dulu</p>
              <p className="text-ink-soft">
                Selama dicek, kamar ini disembunyikan dari pencarian. Mengubah jumlah kamar kosong
                saja nggak perlu dicek.
              </p>
            </div>
          </div>
          <Link href="/pemilik/listing" className={buttonVariants({ size: "lg" })}>
            Simpan dan kirim
          </Link>
          <Link
            href="/pemilik/listing"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Batal
          </Link>
        </aside>
      </div>
    </ConsoleShell>
  );
}
