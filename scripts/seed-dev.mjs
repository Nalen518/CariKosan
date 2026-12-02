// Demo data: accounts, 12 kos around UGM with photos, and verified-stay reviews, so search, map,
// detail and reviews can be tried in the browser.
//
//   Dev:  node --env-file=.env.local scripts/seed-dev.mjs --dev-ref=<dev ref> [--photos=<dir>]
//   Prod: node --env-file=.env.prod.local scripts/seed-dev.mjs --labelled-demo=<prod ref> [--photos=<dir>]
//
// Safety: refuses to run unless the ref passed matches NEXT_PUBLIC_SUPABASE_URL. On production only
// the labelled mode runs: every kos name starts with "[Contoh]", every description says it is demo
// data, account names end with "(contoh)", and no extra admin is created (the existing admin is
// used). Account passwords are random and written to a gitignored file, never printed.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const PRODUCTION_REFS = ["ubzgwrkwyjmtnpnbiegh"]; // PAW
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ref = new URL(url).hostname.split(".")[0];
const LABELLED = Boolean(arg("labelled-demo"));
if (LABELLED ? arg("labelled-demo") !== ref : !arg("dev-ref") || arg("dev-ref") !== ref) {
  console.error(`Refusing to seed ${ref}: the ref you pass must match NEXT_PUBLIC_SUPABASE_URL.`);
  process.exit(1);
}
if (!LABELLED && PRODUCTION_REFS.includes(ref)) {
  console.error(
    `Refusing: ${ref} is production. Use --labelled-demo=${ref} for labelled demo data.`,
  );
  process.exit(1);
}
/** Labelled mode: nobody can mistake the demo kos for real ones. */
const kosLabel = (name) => (LABELLED ? `[Contoh] ${name}` : name);
const personLabel = (name) => (LABELLED ? `${name} (contoh)` : name);
const DEMO_NOTE = "\n\nIni data contoh untuk demo CariKosan, bukan kos sungguhan.";
const CREDENTIALS_FILE = LABELLED ? `.env.demo-accounts-${ref}.local` : ".env.dev-accounts.local";

const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
const ACCOUNTS = [
  {
    key: "admin",
    email: "admin@carikosan.test",
    name: "Admin CariKosan",
    role: "tenant",
    admin: true,
  },
  { key: "sri", email: "sri@carikosan.test", name: "Ibu Sri", role: "owner", verified: true },
  { key: "budi", email: "budi@carikosan.test", name: "Pak Budi", role: "owner", verified: true },
  { key: "rina", email: "rina@carikosan.test", name: "Mbak Rina", role: "owner", verified: false },
  { key: "keisha", email: "keisha@carikosan.test", name: "Keisha", role: "tenant" },
  { key: "nadia", email: "nadia@carikosan.test", name: "Nadia", role: "tenant" },
  { key: "salsa", email: "salsa@carikosan.test", name: "Salsa", role: "tenant" },
];

const { data: existing } = await db.auth.admin.listUsers({ perPage: 200 });
if (existing.users.some((u) => u.email === "sri@carikosan.test")) {
  console.error("Already seeded (sri@carikosan.test exists). Nothing changed.");
  process.exit(1);
}

const ids = {};
const credentials = [];
if (LABELLED) {
  // Use the production admin as the decider; never create another admin.
  const admins = must(
    await db.from("profiles").select("id").eq("role", "admin").is("deleted_at", null).limit(1),
    "find admin",
  );
  if (!admins.length)
    throw new Error("no admin on this project; run scripts/create-admin.mjs first");
  ids.admin = admins[0].id;
}
for (const a of ACCOUNTS.filter((x) => !(LABELLED && x.admin))) {
  const password = `Dev-${crypto.randomBytes(9).toString("base64url")}`;
  const created = must(
    await db.auth.admin.createUser({
      email: a.email,
      password,
      email_confirm: true,
      user_metadata: { role: a.role, display_name: personLabel(a.name) },
    }),
    `create ${a.email}`,
  );
  ids[a.key] = created.user.id;
  credentials.push(
    `# ${a.name} (${a.admin ? "admin" : a.role})\n${a.key.toUpperCase()}_EMAIL=${a.email}\n${a.key.toUpperCase()}_PASSWORD=${password}`,
  );
  const patch = {
    ...(a.admin && { role: "admin", role_chosen: true }),
    ...(a.verified && {
      verified: true,
      verified_at: new Date("2026-08-01T10:00:00+07:00").toISOString(),
    }),
  };
  if (Object.keys(patch).length) {
    must(await db.from("profiles").update(patch).eq("id", ids[a.key]), `profile ${a.key}`);
  }
}
// Verified owners need the decided verification record too (VER-03 reads it; in production only
// ADM-05 sets `verified`, and it always writes this row). Already wiped, as after a real decision.
for (const a of ACCOUNTS.filter((x) => x.verified)) {
  must(
    await db.from("owner_verifications").insert({
      owner_id: ids[a.key],
      status: "approved",
      ocr_status: "ok",
      consent_text: LABELLED
        ? "Data contoh (scripts/seed-dev.mjs), bukan KTP sungguhan"
        : "Demo data (scripts/seed-dev.mjs)",
      consent_at: "2026-07-30T10:00:00+07:00",
      submitted_at: "2026-07-30T10:00:00+07:00",
      decided_by: ids.admin,
      decided_at: "2026-08-01T10:00:00+07:00",
      rationale: LABELLED
        ? "Data contoh untuk demo, bukan verifikasi KTP sungguhan."
        : "Demo data: KTP cocok dengan nama akun.",
    }),
    `verification ${a.key}`,
  );
}

fs.writeFileSync(
  CREDENTIALS_FILE,
  `# Demo accounts on ${ref} (scripts/seed-dev.mjs). Gitignored. Never share publicly.\n\n${credentials.join("\n\n")}\n`,
  { mode: 0o600 },
);

// Owner viewing hours (OWN-11/12, D-1: per owner). weekday 1 = Monday … 7 = Sunday.
const days = (from, to, start, end) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ weekday: from + i, start, end }));
for (const [owner, slotMinutes, weekly] of [
  ["sri", 60, days(1, 6, "09:00", "17:00")],
  ["budi", 60, days(1, 7, "10:00", "18:00")],
  ["rina", 30, days(1, 5, "13:00", "17:00")],
]) {
  must(
    await db
      .from("owner_availability")
      .insert({ owner_id: ids[owner], slot_minutes: slotMinutes, weekly, blocked_dates: [] }),
    `availability ${owner}`,
  );
}

// ---------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------
const areas = Object.fromEntries(
  must(await db.from("areas").select("id, name"), "areas").map((a) => [a.name, a.id]),
);

const inc = { mode: "included", amount: 0 };
const fix = (amount) => ({ mode: "fixed", amount });
const est = (amount) => ({ mode: "estimate", amount });

// [owner, kosName, title, area, lat, lng, gender, total, free, rent, electricity, water, wifi, cleaning, deposit, facilities, cooking, curfew, guests, pets, description]
const LISTINGS = [
  [
    "sri",
    "Kos Melati Sagan",
    "Kamar kipas, KM dalam — Kos Melati Sagan",
    "Sagan",
    -7.7803,
    110.3783,
    "putri",
    6,
    2,
    1150000,
    est(150000),
    fix(50000),
    fix(50000),
    fix(50000),
    1000000,
    ["wifi", "kamar_mandi_dalam", "kasur", "lemari", "dapur", "parkir_motor", "laundry"],
    true,
    "22:00",
    "same_gender_only",
    false,
    "Kos putri tenang di Sagan, jalan kaki 15 menit ke FT UGM. Dapur bersama selalu bersih, ibu kos tinggal di sebelah.",
  ],
  [
    "sri",
    "Kos Seruni Pogung",
    "Kamar AC, KM dalam — Kos Seruni Pogung",
    "Pogung",
    -7.7592,
    110.3735,
    "putri",
    10,
    3,
    1350000,
    inc,
    inc,
    inc,
    fix(25000),
    500000,
    ["ac", "wifi", "kamar_mandi_dalam", "kasur", "lemari", "meja", "parkir_motor", "cctv"],
    true,
    "23:00",
    "same_gender_only",
    false,
    "Dekat Masjid Pogung Raya. Listrik, air dan WiFi sudah termasuk sewa, tinggal bayar kebersihan.",
  ],
  [
    "sri",
    "Kos Teratai Sendowo",
    "Kamar KM dalam — Kos Teratai Sendowo",
    "Sendowo",
    -7.7627,
    110.3768,
    "putri",
    8,
    1,
    1250000,
    est(120000),
    inc,
    fix(50000),
    inc,
    750000,
    ["wifi", "kamar_mandi_dalam", "kasur", "lemari", "dapur"],
    true,
    "22:00",
    "none",
    false,
    "Lima menit ke FMIPA dan FKKMK. Lingkungan sepi, cocok buat belajar.",
  ],
  [
    "budi",
    "Wisma Asri Karangwuni",
    "Kamar luas, parkir motor — Wisma Asri",
    "Karangwuni",
    -7.7589,
    110.3822,
    "putra",
    14,
    4,
    950000,
    est(100000),
    fix(40000),
    fix(50000),
    fix(30000),
    500000,
    ["wifi", "kasur", "lemari", "meja", "dapur", "parkir_motor"],
    true,
    null,
    "any",
    false,
    "Kos putra di Karangwuni, dekat Jakal dan banyak warung makan. Bebas jam malam.",
  ],
  [
    "budi",
    "Kos Jati Jakal",
    "Kamar AC + water heater — Kos Jati",
    "Jakal",
    -7.7548,
    110.3803,
    "putra",
    12,
    5,
    1600000,
    inc,
    inc,
    inc,
    inc,
    1000000,
    [
      "ac",
      "wifi",
      "kamar_mandi_dalam",
      "water_heater",
      "kasur",
      "lemari",
      "meja",
      "parkir_motor",
      "parkir_mobil",
      "cctv",
    ],
    false,
    null,
    "any",
    false,
    "All-in, nggak ada biaya tambahan. Ada parkir mobil dan CCTV 24 jam.",
  ],
  [
    "budi",
    "Kos Barek Indah",
    "Kamar standar — Kos Barek Indah",
    "Barek",
    -7.7655,
    110.3808,
    "campur",
    9,
    2,
    1000000,
    est(120000),
    fix(40000),
    fix(40000),
    fix(20000),
    500000,
    ["wifi", "kasur", "lemari", "dapur", "parkir_motor", "laundry"],
    true,
    "23:00",
    "any",
    true,
    "Dekat Sekolah Pascasarjana dan FKH. Boleh bawa kucing.",
  ],
  [
    "budi",
    "Kos Samirono Baru",
    "Kamar AC dekat UNY — Kos Samirono Baru",
    "Samirono",
    -7.7794,
    110.3879,
    "campur",
    16,
    6,
    1250000,
    est(150000),
    inc,
    inc,
    fix(30000),
    600000,
    ["ac", "wifi", "kasur", "lemari", "meja", "parkir_motor", "cctv"],
    false,
    null,
    "any",
    false,
    "Lokasi strategis di Samirono, dekat jalan Colombo dan pusat makanan.",
  ],
  [
    "rina",
    "Kos Dahlia Blimbingsari",
    "Kamar KM dalam — Kos Dahlia",
    "Blimbingsari",
    -7.7737,
    110.3746,
    "putri",
    7,
    2,
    1300000,
    est(100000),
    fix(50000),
    inc,
    fix(25000),
    800000,
    ["wifi", "kamar_mandi_dalam", "kasur", "lemari", "dapur", "laundry"],
    true,
    "22:00",
    "same_gender_only",
    false,
    "Di belakang Fakultas Kedokteran Gigi, jalan kaki ke kampus.",
  ],
  [
    "rina",
    "Kos Kenanga Klebengan",
    "Kamar hemat — Kos Kenanga",
    "Klebengan",
    -7.7688,
    110.3904,
    "putra",
    11,
    3,
    800000,
    est(100000),
    fix(30000),
    fix(40000),
    fix(20000),
    400000,
    ["wifi", "kasur", "lemari", "dapur", "parkir_motor"],
    true,
    null,
    "any",
    false,
    "Pilihan hemat dekat Gejayan. Dapur bersama dan parkir luas.",
  ],
  [
    "rina",
    "Kos Anggrek Terban",
    "Kamar AC KM dalam — Kos Anggrek",
    "Terban",
    -7.7792,
    110.3733,
    "putri",
    5,
    1,
    1500000,
    est(200000),
    inc,
    inc,
    inc,
    1000000,
    ["ac", "wifi", "kamar_mandi_dalam", "water_heater", "kasur", "lemari", "meja"],
    false,
    "21:00",
    "none",
    false,
    "Kamar baru renovasi, dekat Galeria dan Jl. C. Simanjuntak.",
  ],
  [
    "sri",
    "Kos Mawar Karangmalang",
    "Kamar KM dalam — Kos Mawar",
    "Karangmalang",
    -7.7748,
    110.3862,
    "putri",
    8,
    2,
    1100000,
    est(120000),
    fix(40000),
    fix(50000),
    inc,
    600000,
    ["wifi", "kamar_mandi_dalam", "kasur", "lemari", "dapur", "parkir_motor"],
    true,
    "22:00",
    "same_gender_only",
    false,
    "Di antara UGM dan UNY, dekat Fisipol dan Filsafat.",
  ],
  [
    "budi",
    "Kos Cemara Condongcatur",
    "Kamar besar + parkir mobil — Kos Cemara",
    "Condongcatur",
    -7.7561,
    110.3958,
    "campur",
    20,
    8,
    900000,
    est(130000),
    fix(40000),
    fix(50000),
    fix(25000),
    500000,
    ["wifi", "kasur", "lemari", "meja", "dapur", "parkir_motor", "parkir_mobil", "laundry", "cctv"],
    true,
    null,
    "any",
    true,
    "Kamar luas dan murah, 10 menit naik motor ke UGM. Boleh bawa hewan.",
  ],
];

const photoDir = arg("photos") ?? "public/images";
const photos = fs
  .readdirSync(photoDir)
  .filter((f) => /\.(jpe?g|png)$/i.test(f) && !f.startsWith("icon") && !f.startsWith("logo"))
  .map((f) => path.join(photoDir, f));
if (!photos.length) throw new Error(`no photos in ${photoDir}`);

const listingIds = [];
for (const [i, l] of LISTINGS.entries()) {
  const [
    owner,
    kosName,
    title,
    area,
    lat,
    lng,
    gender,
    total,
    free,
    rent,
    el,
    wa,
    wi,
    cl,
    deposit,
    facilities,
    cooking,
    curfew,
    guests,
    pets,
    description,
  ] = l;
  if (!areas[area]) throw new Error(`unknown area ${area}`);
  const row = must(
    await db
      .from("listings")
      .insert({
        owner_id: ids[owner],
        status: "active",
        kos_name: kosLabel(kosName),
        title: LABELLED ? `[Contoh] ${title}` : title,
        description: LABELLED ? description + DEMO_NOTE : description,
        area_id: areas[area],
        address: `Jl. ${area} No. ${10 + i}, Sleman, D.I. Yogyakarta`,
        location: `SRID=4326;POINT(${lng} ${lat})`,
        gender,
        total_rooms: total,
        available_rooms: free,
        rent,
        electricity_mode: el.mode,
        electricity_amount: el.amount,
        water_mode: wa.mode,
        water_amount: wa.amount,
        wifi_mode: wi.mode,
        wifi_amount: wi.amount,
        cleaning_mode: cl.mode,
        cleaning_amount: cl.amount,
        deposit,
        facilities,
        cooking_allowed: cooking,
        curfew,
        guest_policy: guests,
        pets_allowed: pets,
        submitted_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
    `listing ${kosName}`,
  );
  listingIds.push(row.id);

  // 4 approved photos per listing (≥ 3 required, FR-LST-01), rotating through the pool.
  for (let p = 0; p < 4; p++) {
    const file = photos[(i * 3 + p) % photos.length];
    const ext = path.extname(file).slice(1).toLowerCase().replace("jpeg", "jpg");
    const storagePath = `listings/${row.id}/${crypto.randomUUID()}.${ext}`;
    must(
      await db.storage.from("listing-photos").upload(storagePath, fs.readFileSync(file), {
        contentType: ext === "png" ? "image/png" : "image/jpeg",
      }),
      `upload ${storagePath}`,
    );
    must(
      await db
        .from("listing_photos")
        .insert({ listing_id: row.id, storage_path: storagePath, sort_order: p, approved: true }),
      `photo row ${storagePath}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Verified-stay reviews (completed viewing + confirmed stay → published, FR-REV)
// ---------------------------------------------------------------------------
const REVIEWS = [
  [
    0,
    "nadia",
    5,
    "Ibu Sri ramah, kamar bersih, dapur bersama selalu rapi. Jalan ke FT cuma 15 menit.",
    "2024-08",
    "2026-06",
  ],
  [
    0,
    "salsa",
    4,
    "Tenang buat belajar. Minusnya parkiran motor agak sempit kalau malam.",
    "2025-01",
    "2025-12",
  ],
  [
    0,
    "keisha",
    5,
    "Sudah dua tahun di sini, air lancar dan WiFi stabil buat kuliah online.",
    "2024-09",
    null,
  ],
  [1, "nadia", 5, "All-in beneran, nggak pernah ada tagihan tambahan. AC dingin.", "2025-02", null],
  [
    1,
    "keisha",
    4,
    "Dekat masjid dan banyak warung. Kamar agak kecil tapi rapi.",
    "2025-08",
    "2026-07",
  ],
  [
    3,
    "salsa",
    4,
    "Murah dan luas, bebas jam malam. Kadang berisik kalau akhir pekan.",
    "2025-03",
    "2026-02",
  ],
  [4, "keisha", 5, "Fasilitas lengkap, water heater enak banget pas musim hujan.", "2025-09", null],
  [
    7,
    "nadia",
    3,
    "Lokasi enak dekat kampus, tapi dapurnya sering antre jam makan.",
    "2024-08",
    "2025-07",
  ],
  [
    10,
    "salsa",
    4,
    "Strategis antara UGM dan UNY, ibu kos responsif kalau ada yang rusak.",
    "2025-01",
    null,
  ],
];

for (const [li, tenant, rating, text, from, to] of REVIEWS) {
  const listingId = listingIds[li];
  const start = new Date(`${from}-01T09:00:00+07:00`);
  start.setDate(start.getDate() - 7);
  const viewing = must(
    await db
      .from("viewings")
      .insert({
        listing_id: listingId,
        tenant_id: ids[tenant],
        owner_id: ids[LISTINGS[li][0]],
        start_at: start.toISOString(),
        end_at: new Date(start.getTime() + 30 * 60_000).toISOString(),
        status: "completed",
        completed_at: new Date(start.getTime() + 30 * 60_000).toISOString(),
        stay_confirmed: true,
        stay_from: `${from}-01`,
        stay_to: to ? `${to}-01` : null,
      })
      .select("id")
      .single(),
    `viewing ${tenant}/${li}`,
  );
  must(
    await db.from("reviews").insert({
      listing_id: listingId,
      tenant_id: ids[tenant],
      viewing_id: viewing.id,
      rating,
      text,
      status: "published",
      published_at: new Date().toISOString(),
    }),
    `review ${tenant}/${li}`,
  );
}

console.log(
  `Seeded ${ref}${LABELLED ? " (labelled demo)" : ""}: ${Object.keys(ids).length} accounts, ${LISTINGS.length} listings, ${REVIEWS.length} reviews. Logins: ${CREDENTIALS_FILE}`,
);
