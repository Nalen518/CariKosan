# CariKosan — API Contract (v1)

|                |                                                                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Status**     | Draft 1 — basis for implementation                                                                                                                                                                           |
| **Date**       | 18 November 2026                                                                                                                                                                                             |
| **Stack**      | Next.js (App Router) full-stack on Vercel · Route Handlers under `/api/v1` · Supabase (Postgres + PostGIS, Auth, Storage, Realtime) · OpenRouter (LLM) · PaddleOCR microservice (Python/FastAPI, on Railway) |
| **Supersedes** | The _Web API Design_ section of `CariKosan_LO2_Information_Architecture.pdf` (NestJS version)                                                                                                                |
| **Related**    | `SRD - CariKosan.md` (requirements, FR-IDs) · `CariKosan_Information_Architecture_v2.md` (architecture, navigation)                                                                                          |

Updated 2 December 2026 with the build decisions confirmed by the product owner (SRD §2.7 and the decided open items in SRD §9).

This contract is the **single source of truth** for the HTTP interface. The SRD and the IA refer to endpoints by the IDs in this file (e.g. `LST-01`).

---

## 1. Conventions

### 1.1 Base URL and versioning

- Base path: `https://<domain>/api/v1`. Implemented as Next.js Route Handlers in `app/api/v1/**/route.ts`.
- Breaking changes go into `/api/v2`. Adding optional fields is not a breaking change.

### 1.2 Data path (API-first)

All application data is read and written **through these endpoints**. The browser talks to Supabase directly for exactly three things:

| Direct Supabase use                                                                             | Why                                                                                           |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Auth (`supabase.auth.signUp / signInWithPassword / signInWithOAuth / signOut`, session refresh) | Supabase Auth owns sessions and tokens                                                        |
| Realtime subscription to a chat thread (read-only, see §5)                                      | Serverless functions cannot hold WebSockets                                                   |
| `uploadToSignedUrl` for files, using a signed URL issued by this API                            | Vercel functions have a small request-body limit, so files never pass through a Route Handler |

Row Level Security (RLS) stays enabled on every table as a second safety net. Route Handlers use the user's session client by default and the service-role client only where noted (admin, jobs, OCR).

### 1.3 Authentication

- Supabase Auth: email + password (with email verification) and Google OAuth.
- The browser session lives in cookies via `@supabase/ssr`; Route Handlers read it with `createServerClient`. Non-browser clients may send `Authorization: Bearer <supabase access token>` instead.
- Token refresh, logout and password reset are handled by Supabase Auth, so they are **not** endpoints in this contract.
- **Role at signup:** the client passes `options.data.role = "tenant" | "owner"` to `signUp` (or picks it on a post-OAuth onboarding screen, see `ME-03`). A database trigger creates the `profiles` row: if `role` is `tenant` or `owner` it is stored with `roleChosen = true`; if it is missing (Google sign-up) the row is created with `role = tenant`, `roleChosen = false` and the user must pass ME-03 before using any role-gated endpoint; **any other value (e.g. `admin`) is rejected**. Admins are created only by seed/migration.

### 1.4 Access levels

| Tag           | Meaning                                                       |
| ------------- | ------------------------------------------------------------- |
| `Public`      | No login needed                                               |
| `Public·RL`   | No login needed, rate-limited (§1.9)                          |
| `Auth`        | Any logged-in user whose account status is not `suspended`    |
| `Tenant`      | Role `tenant`                                                 |
| `Owner`       | Role `owner`; on `{id}` routes, only for listings they own    |
| `Admin`       | Role `admin`                                                  |
| `Participant` | The tenant or owner of that inquiry thread / viewing          |
| `Internal`    | Server-to-server only: `Authorization: Bearer ${CRON_SECRET}` |

Accounts with status `restricted` can browse and read but get `403 ACCOUNT_RESTRICTED` on: AI search, sending inquiries/messages, creating viewings, submitting reviews and reports. Accounts with status `suspended` are banned in Supabase Auth and cannot log in.

### 1.5 Formats

- JSON in and out (`Content-Type: application/json`). Field names are `camelCase`.
- IDs are UUID v4 strings.
- Money: **integer Rupiah** (`1500000`, no decimals).
- Timestamps: ISO 8601 with offset (`2026-07-01T10:00:00+07:00`). Viewing slots are always in `Asia/Jakarta`.
- Dates without time: `YYYY-MM-DD`.

### 1.6 Pagination and sorting

List endpoints accept `?page=1&pageSize=20` (max `pageSize` 50) and return:

```json
{ "data": [ ... ], "page": 1, "pageSize": 20, "total": 134 }
```

Sorting: `?sort=field` ascending, `?sort=-field` descending. The allowed fields are listed per endpoint.

### 1.7 Errors — RFC 7807 `application/problem+json`

```json
{
  "type": "https://carikosan.xyz/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_FAILED",
  "detail": "price.rent must be greater than 0",
  "errors": [{ "field": "price.rent", "message": "must be greater than 0" }]
}
```

| Status    | Used for                                                                                              |
| --------- | ----------------------------------------------------------------------------------------------------- |
| 400       | Malformed JSON / bad query parameter                                                                  |
| 401       | Not logged in (`UNAUTHENTICATED`)                                                                     |
| 403       | Wrong role, not the owner, `ACCOUNT_RESTRICTED`, `OWNER_NOT_VERIFIED` (where required)                |
| 404       | Not found, or not visible to this caller                                                              |
| 409       | State conflict (`SLOT_TAKEN`, `ALREADY_REVIEWED`, `INVALID_STATE`)                                    |
| 422       | Validation or business-rule failure (`VALIDATION_FAILED`, `CONTACT_DETAILS_DETECTED`, `NOT_ELIGIBLE`) |
| 429       | Rate limit (`RATE_LIMITED`, with a `Retry-After` header)                                              |
| 502 / 503 | Upstream LLM failure (`AI_UNAVAILABLE`)                                                               |

Validation: every Route Handler validates input with **Zod**. The same schemas are exported from `lib/contracts/*` and reused by the client.

### 1.8 Idempotency

`POST /viewings`, `POST /reports` and `POST /listings/{id}/reviews` accept an optional `Idempotency-Key` header (UUID). A repeated key from the same user within 24 h returns the original response. Keys are stored in the `idempotency_keys` table and pruned daily.

### 1.9 Rate limits

Stored in Postgres (a `rate_limits` table plus a SQL function) because there is no Redis. The numbers are **defaults to tune** (see SRD Open Items).

| Scope                                              | Default              |
| -------------------------------------------------- | -------------------- |
| `POST /ai/*` (guest, per anon session + hashed IP) | 10 requests / 10 min |
| `POST /ai/*` (guest, per hashed IP, any session)   | 30 requests / 10 min |
| `POST /ai/*` (logged in, per user)                 | 30 requests / 10 min |
| `POST /inquiries*` messages (per user)             | 30 / min             |
| `POST /reports` (per user)                         | 10 / day             |

---

## 2. Shared schemas

```ts
type Role = "tenant" | "owner" | "admin";
type AccountStatus = "active" | "warned" | "restricted" | "suspended";
type Gender = "putra" | "putri" | "campur";

type FeeMode = "included" | "fixed" | "estimate"; // included in rent / fixed monthly amount / estimated monthly (e.g. metered listrik)
interface Fee {
  mode: FeeMode;
  amount: number;
} // amount = 0 when mode = "included"

interface PriceBreakdown {
  rent: number; // monthly rent, > 0
  electricity: Fee; // listrik
  water: Fee; // air
  wifi: Fee;
  cleaning: Fee; // kebersihan
  deposit: number; // one-time, >= 0
  monthlyTotal: number; // computed by server: rent + every non-"included" fee amount
}

type Facility =
  | "ac"
  | "wifi"
  | "kamar_mandi_dalam"
  | "water_heater"
  | "kasur"
  | "lemari"
  | "meja"
  | "dapur"
  | "parkir_motor"
  | "parkir_mobil"
  | "laundry"
  | "cctv"; // list is extensible

interface HouseRules {
  cookingAllowed: boolean; // bisa masak
  curfew: string | null; // jam malam "22:00", null = none
  guestPolicy: "none" | "same_gender_only" | "any";
  petsAllowed: boolean;
}

type ListingStatus = "draft" | "pending_review" | "active" | "inactive" | "rejected";

interface ListingCard {
  // used in lists, map, AI results, favorites
  id: string;
  title: string; // e.g. "Kamar AC km dalam — Kos Sri Rejeki"
  kosName: string;
  area: string; // kecamatan/kelurahan from fixed list
  gender: Gender;
  coverPhotoUrl: string;
  price: { rent: number; monthlyTotal: number };
  distanceKm: number | null; // to the campus given in ?campusId, else null
  ownerVerified: boolean;
  rating: { average: number | null; count: number }; // verified-stay reviews only
  availableRooms: number;
  facilities: Facility[]; // card shows a short list (added 1 Dec 2026)
  includedFees: ("electricity" | "water" | "wifi" | "cleaning")[]; // fees with mode "included", for "Udah termasuk …" (added 1 Dec 2026)
}

interface ListingDetail extends ListingCard {
  description: string;
  address: string; // street-level; exact house number optional
  location: { lat: number; lng: number };
  photos: { id: string; url: string; order: number }[]; // >= 3 when active
  price: PriceBreakdown;
  facilities: Facility[];
  rules: HouseRules;
  totalRooms: number;
  owner: { id: string; displayName: string; verified: boolean; verifiedAt: string | null };
  nearbyCampuses: { campusId: string; name: string; distanceKm: number }[]; // 5 nearest, plus ?campusId if not among them (SRD D-13)
  updatedAt: string;
}

interface OwnerListing extends ListingDetail {
  // only for the owner
  status: ListingStatus;
  moderationNote: string | null; // reason from admin when rejected
}
```

---

## 3. Endpoints

**Totals:** 72 HTTP endpoints + 1 Realtime channel + 1 internal OCR-service call. Each row's ID is stable; FR-IDs refer to `SRD - CariKosan.md`.

### 3.1 Me — profile and settings (`/me`)

| ID    | Method & path    | Access | Purpose                                                                   | FR                |
| ----- | ---------------- | ------ | ------------------------------------------------------------------------- | ----------------- |
| ME-01 | `GET /me`        | Auth   | Own profile, role, status, notification preferences                       | FR-AUTH           |
| ME-02 | `PATCH /me`      | Auth   | Update display name, phone (private), notification preferences            | FR-AUTH, FR-NOTIF |
| ME-03 | `POST /me/role`  | Auth   | One-time role pick after Google sign-up (only while `roleChosen = false`) | FR-AUTH           |
| ME-04 | `GET /me/export` | Auth   | Download my personal data as JSON                                         | FR-AUTH-07        |
| ME-05 | `DELETE /me`     | Auth   | Delete my account                                                         | FR-AUTH-08        |

**ME-01 response**

```json
{
  "id": "uuid",
  "email": "dinda@mail.com",
  "displayName": "Dinda",
  "phone": "0812…" | null,
  "role": "tenant",
  "roleChosen": true,
  "status": "active",
  "notificationPrefs": {
    "emailViewingReminders": true,
    "emailReportOutcomes": true,
    "emailNewInquiries": false
  },
  "createdAt": "2026-07-01T10:00:00+07:00"
}
```

**ME-02 request** — any subset of `{ displayName, phone, notificationPrefs }`. `phone` is returned only by ME-01, to the user themselves (for the Settings form), and never on any public or counter-party endpoint. `phone: null` clears it.
**ME-03 request** `{ "role": "tenant" | "owner" }` → `409 INVALID_STATE` if already chosen.
**ME-04 response** `application/json` attachment with profile, favorites, viewings, reviews, inquiries + messages, reports, notifications and (owners) listings. KTP data is never included (it is already deleted after the decision).
**ME-05 request** `{ "confirm": "HAPUS" }` → `204`. Effects: the Supabase Auth user is deleted; profile name/phone/email are erased; favorites, notifications and preferences are deleted; reviews and chat messages stay but show the author as "Pengguna terhapus"; an owner's listings are set `inactive` and their open viewings are cancelled with a notification to the tenant; audit-log rows keep only the user ID. Admins cannot delete themselves via this endpoint. The server runs the erase with the service role, because deleting the Supabase Auth user needs it.

### 3.2 Reference data

| ID     | Method & path      | Access | Purpose                                                                                          | FR             |
| ------ | ------------------ | ------ | ------------------------------------------------------------------------------------------------ | -------------- |
| REF-01 | `GET /campuses`    | Public | Campus/faculty points used for distance (e.g. "FT UGM")                                          | FR-FLT         |
| REF-02 | `GET /areas`       | Public | Allowed area values for filters and listing forms                                                | FR-FLT, FR-OWN |
| REF-03 | `GET /site/banner` | Public | Seasonal availability banner `{ active, message, until }` (from config; 1 July – 31 August, WIB) | FR-HOME        |

### 3.3 Listings — public (`/listings`)

| ID     | Method & path            | Access | Purpose                       | FR      |
| ------ | ------------------------ | ------ | ----------------------------- | ------- |
| LST-01 | `GET /listings`          | Public | Filter search                 | FR-FLT  |
| LST-02 | `GET /listings/featured` | Public | Home shortlist (max 8)        | FR-HOME |
| LST-03 | `GET /listings/map`      | Public | Pins inside a bounding box    | FR-FLT  |
| LST-04 | `GET /listings/{id}`     | Public | Full detail with all-in price | FR-LST  |

**LST-01 query parameters** (all optional, all combined with AND):

| Param                        | Example                                             | Notes                                    |
| ---------------------------- | --------------------------------------------------- | ---------------------------------------- |
| `priceMax`, `priceMin`       | `1500000`                                           | Compared against `monthlyTotal`          |
| `area`                       | `Sleman,Depok`                                      | Comma list, values from REF-02           |
| `gender`                     | `putri`                                             |                                          |
| `facilities`                 | `wifi,ac`                                           | Listing must have **all**                |
| `cookingAllowed`             | `true`                                              |                                          |
| `noCurfew`                   | `true`                                              |                                          |
| `campusId` + `maxDistanceKm` | `ugm-ft`, `2`                                       | Distance via PostGIS from campus point   |
| `verifiedOnly`               | `true`                                              | Owner verified                           |
| `q`                          | `sagan`                                             | Simple text match on title/kos name/area |
| `sort`                       | `monthlyTotal`, `-rating`, `distance`, `-updatedAt` | `distance` requires `campusId`           |

Only `active` listings are returned. Response: paginated `ListingCard[]`.

**LST-02** → `ListingCard[]`. Rule: active listings of verified owners, ordered by rating (min. 3 reviews) then newest (SRD decision D-3).
**LST-03** `?bbox=minLng,minLat,maxLng,maxLat` + any LST-01 filter → `{ data: { id, lat, lng, monthlyTotal, gender, ownerVerified }[] }` (max 300 pins).
**LST-04** → `ListingDetail`. `404` if the listing is not `active` (owners/admins use their own endpoints).

### 3.4 Listings — owner (`/listings`, `/owner`)

| ID     | Method & path                            | Access | Purpose                                                    | FR             |
| ------ | ---------------------------------------- | ------ | ---------------------------------------------------------- | -------------- |
| OWN-01 | `GET /listings/mine`                     | Owner  | Own listings, any status                                   | FR-OWN         |
| OWN-02 | `POST /listings`                         | Owner  | Create listing as `draft`                                  | FR-OWN         |
| OWN-03 | `GET /listings/{id}/edit`                | Owner  | Full `OwnerListing` incl. non-active status                | FR-OWN         |
| OWN-04 | `PATCH /listings/{id}`                   | Owner  | Edit details, price, facilities, rules                     | FR-OWN         |
| OWN-05 | `POST /listings/{id}/submit`             | Owner  | Send to moderation (`draft`/`rejected` → `pending_review`) | FR-OWN, FR-MOD |
| OWN-06 | `PATCH /listings/{id}/status`            | Owner  | `active` ↔ `inactive`                                      | FR-OWN         |
| OWN-07 | `POST /listings/{id}/photos/upload-urls` | Owner  | Get signed upload URLs                                     | FR-OWN         |
| OWN-08 | `POST /listings/{id}/photos`             | Owner  | Register uploaded photos                                   | FR-OWN         |
| OWN-09 | `PATCH /listings/{id}/photos/order`      | Owner  | Reorder / choose cover                                     | FR-OWN         |
| OWN-10 | `DELETE /listings/{id}/photos/{photoId}` | Owner  | Remove a photo                                             | FR-OWN         |
| OWN-11 | `GET /owner/availability`                | Owner  | Weekly viewing hours + blocked dates                       | FR-VIEW        |
| OWN-12 | `PUT /owner/availability`                | Owner  | Replace weekly hours + blocked dates                       | FR-VIEW        |

**OWN-02 / OWN-04 request**

```json
{
  "kosName": "Kos Sri Rejeki",
  "title": "Kamar AC km dalam",
  "description": "…",
  "area": "Sagan",
  "address": "Jl. …",
  "location": { "lat": -7.7801, "lng": 110.3782 },
  "gender": "putri",
  "totalRooms": 6,
  "availableRooms": 2,
  "price": {
    "rent": 1300000,
    "electricity": { "mode": "estimate", "amount": 100000 },
    "water": { "mode": "included", "amount": 0 },
    "wifi": { "mode": "included", "amount": 0 },
    "cleaning": { "mode": "fixed", "amount": 25000 },
    "deposit": 500000
  },
  "facilities": ["ac", "wifi", "kamar_mandi_dalam", "dapur"],
  "rules": {
    "cookingAllowed": true,
    "curfew": "22:00",
    "guestPolicy": "same_gender_only",
    "petsAllowed": false
  }
}
```

Pricing validation: all amounts are integers ≥ 0, `rent` > 0, `amount` = 0 when `mode` = `included`, `availableRooms` ≤ `totalRooms`. `monthlyTotal` is computed by the server and ignored if sent.

**Re-moderation rule:** OWN-04 on an `active` listing that changes `price`, `photos`, `kosName`, `title`, `description`, `facilities`, `rules`, `gender`, `area`, `location` or `address` moves it to `pending_review`. It is hidden from public search until approved. Changing only `availableRooms` does not trigger re-moderation. The same edits on an `inactive` listing are remembered: reactivating it (OWN-06 → `active`) then moves it to `pending_review` instead of live, so deactivate → edit → reactivate cannot skip moderation (security fix, 2 Dec 2026). OWN-06 returns the resulting status.

**OWN-05** fails with `422 NOT_ELIGIBLE` if the listing has fewer than 3 photos or any required field is missing. Unverified owners **may** submit; once approved their listings appear in search with "Belum diverifikasi" (SRD D-5, FR-LST-03).

**OWN-06 request** `{ "status": "active" | "inactive" }`. Only allowed from `active`/`inactive` (`409 INVALID_STATE` otherwise).

**OWN-07 request** `{ "files": [{ "contentType": "image/jpeg", "sizeBytes": 812345 }] }` (max 10 per call, jpeg/png/webp, ≤ 5 MB each) →

```json
{
  "uploads": [
    { "path": "listings/{listingId}/{uuid}.jpg", "signedUrl": "…", "token": "…", "expiresAt": "…" }
  ]
}
```

The client uploads with `supabase.storage.from('listing-photos').uploadToSignedUrl(path, token, file)`.
**OWN-08 request** `{ "paths": ["listings/{listingId}/{uuid}.jpg"] }` → the server checks each object exists and belongs to this listing, then creates the photo rows. Max 20 photos per listing.
**OWN-09 request** `{ "photoIds": ["…in display order…"] }` (first = cover).

**OWN-12 request**

```json
{
  "slotMinutes": 30,
  "weekly": [
    { "weekday": 1, "start": "09:00", "end": "17:00" },
    { "weekday": 6, "start": "09:00", "end": "12:00" }
  ],
  "blockedDates": ["2026-08-17"]
}
```

`weekday`: 1 = Monday … 7 = Sunday. Availability is per owner and applies to all their listings (SRD decision D-1).

### 3.5 AI search (`/ai`)

| ID    | Method & path      | Access    | Purpose                                                           | FR               |
| ----- | ------------------ | --------- | ----------------------------------------------------------------- | ---------------- |
| AI-01 | `POST /ai/search`  | Public·RL | Natural-language search with clarifying follow-ups                | FR-AI-S, FR-AI-C |
| AI-02 | `POST /ai/compare` | Public·RL | Natural-language comparison of 2–3 listings + follow-up questions | FR-AI-CMP        |

The server is **stateless**: the client keeps the conversation and sends it with each call. Each call is still written to `ai_query_logs` (FR-AILOG).

**AI-01 request**

```json
{
  "sessionId": "client-generated uuid, stored in sessionStorage",
  "messages": [
    { "role": "user", "content": "kos yang tenang" },
    { "role": "assistant", "content": "Maksudnya tenang yang mana? …" },
    { "role": "user", "content": "jauh dari jalan raya, putri, budget 1,5 juta dekat FT UGM" }
  ],
  "filters": null
}
```

- `messages`: 1–20 turns, each `content` ≤ 1000 chars. The last one must be `role: "user"`.
- `filters`: optional, the `filters` object from the previous response, so earlier constraints carry over (FR-AI-C-02) even if the model misses them.

**AI-01 response**

```json
{
  "logId": "uuid",
  "type": "results",
  "reply": "Ada 4 kos putri dekat FT UGM di bawah Rp1,5 juta yang bisa masak …",
  "filters": {
    "gender": "putri",
    "priceMax": 1500000,
    "campusId": "ugm-ft",
    "maxDistanceKm": 2,
    "cookingAllowed": true,
    "facilities": [],
    "area": [],
    "noCurfew": null,
    "quietPreference": "away_from_main_road"
  },
  "relaxed": [],
  "clarification": null,
  "results": [/* ListingCard[] — max 10, ranked */]
}
```

| `type`                          | When                                                 | Fields set                                                                                                                                                                                                       |
| ------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `results`                       | Exact matches found                                  | `results` (≥ 1), `relaxed: []`                                                                                                                                                                                   |
| `results` + `relaxed` non-empty | No exact match; nearest matches returned             | `relaxed: [{ "field": "priceMax", "from": 1500000, "to": 1700000, "explanation": "budget dinaikkan 200 ribu" }]`, and `reply` starts with a clear "tidak ada yang cocok persis" message (FR-AI-S-03)             |
| `clarification`                 | Intent is ambiguous or incomplete                    | `clarification: { "question": "…", "options": [{ "label": "Jauh dari jalan raya", "value": "away_from_main_road" }, { "label": "Jam malam ketat", "value": "strict_curfew" }] }` with ≥ 2 options, `results: []` |
| `out_of_scope`                  | Not about finding kos, or a prompt-injection attempt | `reply` is a fixed polite refusal; the log is auto-flagged                                                                                                                                                       |

**Ranking:** among matching listings, verified owners first, then distance to the requested campus, then price closest to the budget, then rating. All approved listings can appear; each card carries `ownerVerified`.

**Relaxing (FR-AI-S-03, SRD D-11):** when nothing matches exactly, the server tries these cumulative steps and stops at the first one with results: budget +10 %; budget +20 %; + distance +1 km; + distance +2 km; + the facility, cooking and curfew requirements dropped. Gender and area are never relaxed. Each loosened field appears in `relaxed` with an Indonesian `explanation`.

**Filters:** `priceMin` is optional. `quietPreference` is kept in `filters` so the conversation remembers it, but it is **not** a search filter (no listing data covers it); the reply suggests asking the owner.

**Grounding rule:** the LLM never writes listing facts from memory. It (1) extracts `filters` as structured JSON via tool calling, (2) the server runs the same query as LST-01, and (3) the LLM writes `reply` using only the returned rows. Any listing ID in the reply that is not in `results` is stripped before the response is sent. Prompt-injection attempts are detected before the model is called and answered with the fixed `out_of_scope` reply.

**AI-02 request**

```json
{
  "sessionId": "uuid",
  "listingIds": ["a", "b", "c"],
  "messages": [{ "role": "user", "content": "bandingkan" }],
  "campusId": "ugm-ft"
}
```

`listingIds`: 2–3 active listings. **Response**

```json
{
  "logId": "uuid",
  "reply": "Kos A paling murah (Rp1,35 jt all-in) tapi 2,1 km dari FT …",
  "table": [
    {
      "listingId": "a",
      "monthlyTotal": 1350000,
      "distanceKm": 2.1,
      "facilities": ["wifi"],
      "rating": 4.6,
      "ownerVerified": true
    }
  ],
  "unknownAttributes": ["noise level"]
}
```

Follow-ups ("mana yang lebih tenang?") reuse AI-02 with more `messages`. If the answer is not in the listing data, `reply` says so and the attribute is added to `unknownAttributes` (FR-AI-CMP-02).

LLM provider: OpenRouter (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`). The model must support tool calling / JSON output. Model (SRD OI-1, decided 2 Dec 2026): `openai/gpt-5.6-luna`, called with `provider.data_collection: "deny"` and `require_parameters: true`, and without `temperature` (the model rejects it). Both AI routes set `maxDuration = 60` s (Vercel Hobby allows 300 s; worst case is two 20 s model calls).

### 3.6 Favorites and compare (`/favorites`, `/compare`)

| ID     | Method & path                      | Access | Purpose                                     | FR     |
| ------ | ---------------------------------- | ------ | ------------------------------------------- | ------ |
| FAV-01 | `GET /favorites`                   | Tenant | Saved listings (`ListingCard[]`, paginated) | FR-FAV |
| FAV-02 | `PUT /favorites/{listingId}`       | Tenant | Save (idempotent, `204`)                    | FR-FAV |
| FAV-03 | `DELETE /favorites/{listingId}`    | Tenant | Unsave (`204`)                              | FR-FAV |
| FAV-04 | `GET /compare?ids=a,b,c&campusId=` | Public | Structured side-by-side table (2–3 IDs)     | FR-FAV |

**FAV-04 response** `{ "data": [{ "listingId", "title", "price": PriceBreakdown, "distanceKm", "facilities", "rules", "ownerVerified", "rating" }] }`.

### 3.7 Viewings (`/viewings`)

| ID    | Method & path                            | Access      | Purpose                                                       | FR              |
| ----- | ---------------------------------------- | ----------- | ------------------------------------------------------------- | --------------- |
| VW-01 | `GET /listings/{id}/slots?from=&to=`     | Public      | Free slots (max 14-day range)                                 | FR-VIEW         |
| VW-02 | `POST /viewings`                         | Tenant      | Book a slot                                                   | FR-VIEW         |
| VW-03 | `GET /viewings/mine?when=upcoming\|past` | Tenant      | My viewings                                                   | FR-VIEW         |
| VW-04 | `GET /viewings/calendar?from=&to=`       | Owner       | Owner calendar, all listings                                  | FR-VIEW         |
| VW-05 | `PATCH /viewings/{id}/confirm`           | Owner       | Confirm a requested viewing                                   | FR-VIEW         |
| VW-06 | `PATCH /viewings/{id}/cancel`            | Participant | Cancel, with optional reason                                  | FR-VIEW         |
| VW-07 | `POST /viewings/{id}/reschedule`         | Participant | Propose a new slot                                            | FR-VIEW         |
| VW-08 | `PATCH /viewings/{id}/reschedule`        | Participant | Accept / decline the other side's proposal                    | FR-VIEW         |
| VW-09 | `PATCH /viewings/{id}/outcome`           | Owner       | Change an auto-completed viewing to `no_show` (within 3 days) | FR-VIEW, FR-REV |
| VW-10 | `POST /viewings/{id}/stay`               | Owner       | Confirm the tenant actually stayed (unlocks the review)       | FR-REV          |

**Viewing states**

```
requested ──confirm──▶ confirmed ──(end time passes, JOB-04)──▶ completed ──stay──▶ completed (stayConfirmed)
    │                     │                                         └──owner, ≤ 3 days──▶ no_show
    ├─cancel──▶ cancelled ◀┘
    └─(reschedule proposal accepted → back to requested/confirmed with the new time)
```

**VW-01 response** `{ "slotMinutes": 30, "slots": [{ "start": "2026-07-02T09:00:00+07:00", "end": "…09:30…" }] }` — from the owner's weekly hours, minus blocked dates, minus `requested`/`confirmed` viewings, minus anything less than 2 h from now.
**VW-02 request** `{ "listingId": "…", "start": "2026-07-02T09:00:00+07:00", "note": "optional", "inquiryId": "optional" }` → `201` viewing. `409 SLOT_TAKEN` if no longer free (enforced by a unique constraint on owner + start for active viewings). The owner gets an in-app notification.
**Viewing object**

```json
{
  "id": "uuid", "listing": { "id", "title", "kosName", "area", "coverPhotoUrl" },
  "tenant": { "id", "displayName" }, "start": "…", "end": "…",
  "status": "requested", "stayConfirmed": false, "stay": null,
  "pendingReschedule": null, "inquiryId": "uuid|null", "note": "…", "createdAt": "…"
}
```

**VW-07 request** `{ "start": "…" }` → sets `pendingReschedule: { proposedBy: "tenant"|"owner", start }`. **VW-08 request** `{ "accept": true }` — only the _other_ participant may answer. Accepting moves the viewing to the new time with status `requested` (if the tenant proposed) or `confirmed` (if the owner proposed).
**VW-09 request** `{ "outcome": "no_show" }`, allowed only on a `completed` viewing, by its owner, within 3 days after `end`, and only if the stay is not yet confirmed. Any `pending_stay` review linked to it is removed and the tenant is notified.
**VW-10 request** `{ "stayStart": "2026-08", "stayEnd": "2027-07" | null }` (month precision → "approximate stay period"). Allowed only on `completed` viewings. Side effect: every `pending_stay` review by that tenant on that listing becomes `published` (FR-REV-02).

Automatic behaviour (jobs, §3.14): reminders 24 h and 2 h before a confirmed viewing; if a viewing stays `requested` for 24 h, the tenant is notified with up to 3 alternative free slots (FR-VIEW-04).

### 3.8 Reviews

| ID     | Method & path                 | Access | Purpose                                | FR     |
| ------ | ----------------------------- | ------ | -------------------------------------- | ------ |
| REV-01 | `GET /listings/{id}/reviews`  | Public | Published (verified-stay) reviews only | FR-REV |
| REV-02 | `POST /listings/{id}/reviews` | Tenant | Submit a review                        | FR-REV |
| REV-03 | `GET /reviews/mine`           | Tenant | My reviews incl. `pending_stay`        | FR-REV |

**REV-02 request** `{ "rating": 1-5, "text": "20–2000 chars", "viewingId": "uuid" }`.
Eligibility: `viewingId` must be the caller's own `completed` viewing for this listing (viewings become `completed` automatically after their end time, JOB-04) → else `422 NOT_ELIGIBLE`. One review per tenant per listing → `409 ALREADY_REVIEWED`.
Result status: `published` if the stay for that viewing is already confirmed; otherwise `pending_stay` (hidden from REV-01 until VW-10).
**Review object (public)** `{ "id", "rating", "text", "authorDisplayName", "verifiedStay": { "from": "2026-08", "to": "2027-07" | null }, "createdAt" }`.

### 3.9 Inquiries and chat (`/inquiries`)

| ID     | Method & path                          | Access        | Purpose                                    | FR      |
| ------ | -------------------------------------- | ------------- | ------------------------------------------ | ------- |
| INQ-01 | `POST /inquiries`                      | Tenant        | Open a thread on a listing (first message) | FR-CHAT |
| INQ-02 | `GET /inquiries`                       | Tenant, Owner | Inbox, unread first then newest            | FR-CHAT |
| INQ-03 | `GET /inquiries/{id}/messages?before=` | Participant   | Message history (cursor, 50 per page)      | FR-CHAT |
| INQ-04 | `POST /inquiries/{id}/messages`        | Participant   | Send a message                             | FR-CHAT |
| INQ-05 | `PATCH /inquiries/{id}/read`           | Participant   | Mark thread read for the caller            | FR-CHAT |

**INQ-01 request** `{ "listingId": "…", "message": "Bu, tamu boleh menginap?" }`. If the tenant already has a thread for that listing, the message is appended to it and that thread is returned (`200` instead of `201`).
**INQ-02 item** `{ "id", "listing": { "id", "title" }, "counterpart": { "id", "displayName" }, "lastMessage": { "snippet": "first 80 chars", "at" }, "unreadCount": 2 }` — no phone or email is ever included.
**INQ-04 request** `{ "body": "≤ 2000 chars", "confirmContactShare": false }`.
**Contact-detail warning (FR-CHAT-03):** the server checks `body` for phone numbers (`08…`, `+62…`, `62…`, spaced/dotted variants), emails, WhatsApp/`wa.me` links and social handles. When something is found and `confirmContactShare` is not `true`, it returns `422 CONTACT_DETAILS_DETECTED` with the matched kinds; the client shows a warning and the user can resend with `confirmContactShare: true`. The message is then sent unchanged and flagged `containsContact = true`. The client also runs the same regex before sending, so the warning appears without a round-trip. _(Decision 18 Nov 2026: warn, then allow — as in the PRD; the old IA's "mask" is dropped.)_

### 3.10 Reports (`/reports`)

| ID     | Method & path       | Access | Purpose                      | FR     |
| ------ | ------------------- | ------ | ---------------------------- | ------ |
| RPT-01 | `POST /reports`     | Tenant | Report a listing or an owner | FR-RPT |
| RPT-02 | `GET /reports/mine` | Tenant | My reports and their outcome | FR-RPT |

**RPT-01 request** `{ "targetType": "listing" | "owner", "targetId": "uuid", "reason": "fake_photos" | "misleading_price" | "owner_unresponsive" | "other", "details": "required when reason = other, ≤ 1000 chars" }` → `201 { id, status: "open" }`. It is immediately visible in ADM-06.

### 3.11 Owner verification (`/verification`)

| ID     | Method & path                       | Access | Purpose                                             | FR     |
| ------ | ----------------------------------- | ------ | --------------------------------------------------- | ------ |
| VER-01 | `POST /verification/ktp/upload-url` | Owner  | Signed upload URL into the private `ktp` bucket     | FR-VER |
| VER-02 | `POST /verification/ktp`            | Owner  | Submit with consent → runs OCR → enters admin queue | FR-VER |
| VER-03 | `GET /verification/status`          | Owner  | Current state                                       | FR-VER |

**VER-01 request** `{ "contentType": "image/jpeg", "sizeBytes": 1200000 }` (jpeg/png, ≤ 5 MB) → `{ path, signedUrl, token, expiresAt }`. Only allowed when status is `none` or `rejected`.
**VER-02 request** `{ "path": "ktp/{userId}/{uuid}.jpg", "consent": true }` — `consent` must be `true` (422 otherwise). The server:

1. Confirms the object exists under the caller's folder.
2. Calls the OCR service (§7) with a 60-second signed read URL.
3. Stores `{ nik, name, dob, confidence, ocrStatus }` **encrypted at the column level** (pgcrypto / Supabase Vault key).
4. Sets status `pending_review`. If OCR fails or `confidence` < threshold, it sets `ocrStatus = "low_confidence" | "failed"` and **still** queues the request for manual review (never auto-reject, FR-VER-03).

Response: always `202 { status: "pending_review", ocrStatus }` once the image and consent are valid. If the OCR service is down or times out, the submission is saved with `ocrStatus = "failed"` and still queued for manual review (no error is returned to the owner).
**VER-03 response** `{ "status": "none" | "pending_review" | "approved" | "rejected", "submittedAt", "decidedAt", "rejectionReason": "string|null" }`. NIK/name/DOB are **never** returned to the owner or anyone outside ADM-04.

### 3.12 Notifications (`/notifications`)

| ID     | Method & path                    | Access | Purpose                                      | FR       |
| ------ | -------------------------------- | ------ | -------------------------------------------- | -------- |
| NTF-01 | `GET /notifications?unreadOnly=` | Auth   | My notifications (paginated) + `unreadCount` | FR-NOTIF |
| NTF-02 | `PATCH /notifications/{id}/read` | Auth   | Mark one read                                | FR-NOTIF |
| NTF-03 | `PATCH /notifications/read-all`  | Auth   | Mark all read                                | FR-NOTIF |

**Notification object** `{ "id", "type", "title", "body", "link": "/akun/viewings/…", "readAt": null, "createdAt" }`.
`type` ∈ `viewing_requested`, `viewing_confirmed`, `viewing_cancelled`, `viewing_reschedule_proposed`, `viewing_reminder`, `viewing_unconfirmed_24h`, `inquiry_message`, `report_resolved`, `listing_moderated`, `verification_decided`, `review_published`, `account_warned`, `account_status_changed`.
Email (via the email provider, see SRD OI-4) is sent for `viewing_confirmed`, `viewing_reminder`, `viewing_unconfirmed_24h`, `report_resolved`, `verification_decided` and `inquiry_message`, each only if the matching preference in ME-02 is on. All are on by default except `inquiry_message`.

| Type                                                               | Preference                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `viewing_confirmed`, `viewing_reminder`, `viewing_unconfirmed_24h` | `emailViewingReminders`                                             |
| `report_resolved`                                                  | `emailReportOutcomes`                                               |
| `inquiry_message`                                                  | `emailNewInquiries`                                                 |
| `verification_decided`                                             | none, always sent (owners have no settings screen for it, SRD D-15) |

Emails are sent by JOB-05 through Resend (SRD OI-4). The email repeats the in-app title and body with a link into the app; it never contains another user's contact details. Notifications older than 24 h are not emailed late.

### 3.13 Admin (`/admin`)

| ID     | Method & path                                         | Access | Purpose                                                     | FR             |
| ------ | ----------------------------------------------------- | ------ | ----------------------------------------------------------- | -------------- |
| ADM-01 | `GET /admin/listings/pending`                         | Admin  | Moderation queue (oldest first)                             | FR-MOD         |
| ADM-02 | `PATCH /admin/listings/{id}/moderation`               | Admin  | Approve / reject with reason                                | FR-MOD         |
| ADM-03 | `GET /admin/verifications?status=`                    | Admin  | Verification queue                                          | FR-VER, FR-MOD |
| ADM-04 | `GET /admin/verifications/{id}`                       | Admin  | OCR fields + confidence + signed KTP image URL (≤ 5 min)    | FR-VER         |
| ADM-05 | `PATCH /admin/verifications/{id}/decision`            | Admin  | Approve / reject with required rationale → deletes KTP data | FR-VER         |
| ADM-06 | `GET /admin/reports?status=`                          | Admin  | Reported listings/owners                                    | FR-RPT, FR-MOD |
| ADM-07 | `PATCH /admin/reports/{id}/resolution`                | Admin  | Resolve report, optional action on target                   | FR-RPT         |
| ADM-08 | `GET /admin/ai-logs`                                  | Admin  | Filter AI query logs                                        | FR-AILOG       |
| ADM-09 | `PATCH /admin/ai-logs/{id}/action`                    | Admin  | Review + warn / restrict / escalate / dismiss               | FR-AILOG       |
| ADM-10 | `GET /admin/users?role=&status=&q=`                   | Admin  | User list                                                   | FR-MOD         |
| ADM-11 | `PATCH /admin/users/{id}/status`                      | Admin  | Warn / restrict / suspend / restore                         | FR-MOD         |
| ADM-12 | `GET /admin/audit-log?actorId=&targetType=&from=&to=` | Admin  | Audit trail (read-only)                                     | FR-MOD         |

**ADM-02 request** `{ "decision": "approve" | "reject", "note": "required when reject" }` → listing becomes `active` or `rejected`; the owner gets a `listing_moderated` notification.
**ADM-04 response**

```json
{
  "id": "uuid", "owner": { "id", "displayName", "email" },
  "submittedAt": "…", "ocrStatus": "ok" | "low_confidence" | "failed",
  "fields": { "nik": "3404…", "name": "SRI …", "dob": "1974-03-12" },
  "confidence": { "overall": 0.91, "nik": 0.97, "name": 0.88, "dob": 0.93 },
  "imageUrl": "signed URL, expires in ≤ 300 s"
}
```

Every call to ADM-04 writes an audit entry (`verification.viewed`).
**ADM-05 request** `{ "decision": "approve" | "reject", "rationale": "required, ≥ 10 chars" }`. In one transaction: set the decision, set `owner.verified` / `verifiedAt`, write the audit entry, **delete the KTP object from Storage and null the encrypted NIK/name/DOB columns** (FR-VER-05). Only status, decision, decidedAt, adminId and rationale are kept. On approve, the badge shows on every listing of that owner (it is read from the owner row, so no per-listing update is needed).
**ADM-07 request** `{ "outcome": "action_taken" | "no_violation" | "duplicate", "note": "required", "listingAction": "none" | "deactivate" | null, "ownerAction": "none" | "warn" | "restrict" | "suspend" | null }` → reporter gets `report_resolved` (FR-RPT-03).
**ADM-08 query** `from`, `to` (dates), `classification=normal|flagged|error|out_of_scope`, `reviewed=true|false`, `userId`, `q` (text in query). **Item**

```json
{ "id", "createdAt", "userId": "uuid|null", "anonSessionId": "uuid|null", "endpoint": "search|compare",
  "queryText": "…", "responseText": "…", "responseType": "results|clarification|out_of_scope",
  "parsedFilters": { }, "resultIds": ["…"], "classification": "flagged", "flagReasons": ["prompt_injection"],
  "model": "openrouter/…", "latencyMs": 1830, "reviewedAt": null, "action": null }
```

**ADM-09 request** `{ "action": "dismiss" | "warn" | "restrict" | "escalate", "note": "required" }`. `warn`/`restrict` update the user's account status (logged-in users only; for guest logs, `restrict` blocks the anon session + hashed IP from AI endpoints for 7 days). `escalate` marks the log for senior review. All actions write to the audit log (FR-AILOG-03). `warn` on a guest log returns `422 VALIDATION_FAILED` (there is no account to warn); `warn` never lowers a stricter status (a restricted user stays restricted). Blocks are stored in `ai_guest_blocks`; a blocked guest gets `403 ACCOUNT_RESTRICTED` from AI-01/AI-02.
**ADM-11 request** `{ "action": "warn" | "restrict" | "suspend" | "restore", "reason": "required" }`. `suspend` also bans the user in Supabase Auth; `restore` lifts it. Admins cannot change other admins.

**Audit log entry** `{ "id", "at", "actorId", "action": "listing.approved", "targetType", "targetId", "reason", "meta": {} }`. It is append-only (no UPDATE/DELETE grants).

### 3.14 Internal jobs (`/internal/jobs`)

| ID     | Method & path                              | Access   | Schedule        | FR          |
| ------ | ------------------------------------------ | -------- | --------------- | ----------- |
| JOB-01 | `POST /internal/jobs/viewing-reminders`    | Internal | every 15 min    | FR-VIEW-03  |
| JOB-02 | `POST /internal/jobs/unconfirmed-viewings` | Internal | every 15 min    | FR-VIEW-04  |
| JOB-03 | `POST /internal/jobs/storage-sweep`        | Internal | daily 03:00 WIB | FR-VER-05   |
| JOB-04 | `POST /internal/jobs/complete-viewings`    | Internal | every 15 min    | FR-VIEW-06  |
| JOB-05 | `POST /internal/jobs/send-emails`          | Internal | every 5 min     | FR-NOTIF-02 |

Triggered by **Supabase `pg_cron` + `pg_net`** with `Authorization: Bearer ${CRON_SECRET}` (Vercel Cron frequency depends on the Vercel plan; pg_cron has no such limit). Every job is idempotent (it marks what it has already processed).
JOB-04 sets `confirmed` viewings whose `end` has passed to `completed`.
JOB-03 deletes KTP objects older than 24 h that have no submitted verification (abandoned uploads), and listing photos never registered via OWN-08.
JOB-05 emails recent notifications (see §3.12) and sets `email_sent_at` on each one it has handled (sent, or not wanted by the user's settings). Until `EMAIL_PROVIDER_API_KEY` and `EMAIL_FROM` are set it sends nothing and returns `{ "configured": false }`.

Database-only housekeeping (pg_cron, no HTTP call): rate-limit windows and idempotency keys are pruned daily at 03:30 WIB, and AI query logs older than **90 days** are deleted daily at 03:40 WIB (SRD OI-7).

---

## 4. Endpoint index (count check)

| Group                           | IDs       | Count  |
| ------------------------------- | --------- | ------ |
| Me                              | ME-01…05  | 5      |
| Reference                       | REF-01…03 | 3      |
| Listings (public)               | LST-01…04 | 4      |
| Listings (owner) + availability | OWN-01…12 | 12     |
| AI                              | AI-01…02  | 2      |
| Favorites & compare             | FAV-01…04 | 4      |
| Viewings                        | VW-01…10  | 10     |
| Reviews                         | REV-01…03 | 3      |
| Inquiries                       | INQ-01…05 | 5      |
| Reports                         | RPT-01…02 | 2      |
| Verification                    | VER-01…03 | 3      |
| Notifications                   | NTF-01…03 | 3      |
| Admin                           | ADM-01…12 | 12     |
| Internal jobs                   | JOB-01…05 | 5      |
| **Total HTTP**                  |           | **73** |

Plus: 1 Realtime channel (§5) and 1 internal call to the OCR service (§7).

**Changes from the NestJS API map (53 endpoints):**

- **Removed (5):** `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` (now Supabase Auth client calls) and `WS /socket.io` (now Supabase Realtime, §5). `/auth/me` → `ME-01`.
- **Changed:** multipart photo/KTP uploads → signed upload URLs (OWN-07/08, VER-01/02). `PUT /listings/{id}` → `PATCH` + explicit submit (OWN-04/05). `GET /admin/verifications/{id}/image` merged into ADM-04.
- **Added to cover PRD gaps:** settings and privacy controls (ME-02…05), reference data (REF-01…03), owner edit view + photo order (OWN-03/09), availability (OWN-11/12), reschedule (VW-07/08), viewing outcome (VW-09), mark inquiry read (INQ-05), mark-all-read (NTF-03), audit log (ADM-12), jobs (JOB-01…05).

---

## 5. Realtime contract (chat)

- Sending always goes through **INQ-04** (validation, contact check, rate limit, notification).
- Receiving: the client subscribes to Supabase Realtime **Postgres Changes**:

```ts
supabase
  .channel(`inquiry:${inquiryId}`)
  .on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "inquiry_messages",
      filter: `inquiry_id=eq.${inquiryId}`,
    },
    (payload) => appendMessage(payload.new),
  )
  .subscribe();
```

- RLS on `inquiry_messages` allows `SELECT` only to the thread's tenant and owner, so Realtime only delivers rows to participants.
- Clients have **no INSERT** on `inquiry_messages` (nor on `reports`): the API writes them with the service role after its checks, so the contact flag (D-8) and the rate limits (§1.9) cannot be skipped by calling Supabase directly (security fix, 2 Dec 2026).
- Payload (`payload.new`): `{ id, inquiry_id, sender_id, body, contains_contact, created_at }`.
- The inbox badge uses NTF-01 polling (60 s) or a subscription to the user's own `notifications` rows.

---

## 6. Environment variables

| Name                                                        | Used by                                                     |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + server session client                             |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | Server only: admin endpoints, jobs, OCR, storage signing    |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`                    | AI-01, AI-02                                                |
| `OCR_SERVICE_URL`, `OCR_SERVICE_SECRET`                     | VER-02                                                      |
| `KTP_ENCRYPTION_KEY` (or a Vault secret name)               | Column encryption of OCR fields                             |
| `CRON_SECRET`                                               | JOB-* (same value as the Vault secret `cron_secret`)        |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM`                      | JOB-05 email notifications (Resend key, `noreply@<domain>`) |
| `RATE_LIMIT_SALT`                                           | Hashing IPs for guest rate limits / AI logs                 |

---

## 7. Internal contract — OCR microservice

Python FastAPI + PaddleOCR, deployed as a container (e.g. Railway). Not reachable by browsers.

`POST {OCR_SERVICE_URL}/v1/ktp/extract`
Headers: `Authorization: Bearer ${OCR_SERVICE_SECRET}`, `Content-Type: application/json`

```json
{ "imageUrl": "Supabase signed read URL, expires in 60 s", "requestId": "uuid" }
```

Response `200`

```json
{
  "requestId": "uuid",
  "fields": { "nik": "3404xxxxxxxxxxxx", "name": "SRI …", "dob": "1974-03-12" },
  "confidence": { "overall": 0.91, "nik": 0.97, "name": 0.88, "dob": 0.93 },
  "rawTextLines": 18,
  "engine": "paddleocr-<version>"
}
```

Rules:

- The service downloads the image into memory only. It **never writes it to disk or a log**, and does not log `fields`.
- NIK is checked as 16 digits; if it fails, `nik` is `null` and `confidence.nik` is `0`.
- Any field it cannot read is `null`. The service never fails a request just because of low confidence (the Next.js side decides).
- Errors: `401` bad secret, `422` the image can't be decoded, `500`/timeout → the Next.js side treats it as `ocrStatus = "failed"`. Next.js timeout: 30 s.
- `GET /health` → `200 { "ok": true }` for uptime checks.
