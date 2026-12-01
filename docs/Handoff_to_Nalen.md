# Handoff — from Rafi to Nalen (1 Dec 2026)

Hi Nalen. The backend from `docs/Backend_Handoff.md` is built and tested, and the first pages are
connected to it. This file covers what is done, what I decided where the docs were silent (please
confirm), what I need from you, and what is left before we deploy.

Everything is on branch `Development`.

## 1. Status

| Area                             | State                                                                                                                                                                                                          |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API (`app/api/v1`)               | **All 72 endpoints** in `API_Contract.md` §4                                                                                                                                                                   |
| Database (`supabase/migrations`) | 14 migrations: schema, RLS on every table, triggers, PostGIS, storage, Realtime, `pg_cron` jobs, UGM areas/campuses                                                                                            |
| OCR service (`services/ocr`)     | PaddleOCR + FastAPI, Docker image builds for x86 (Railway)                                                                                                                                                     |
| AI search / compare              | Working with a real model (see §2.1)                                                                                                                                                                           |
| Pages connected to the API       | `/kos` (filters + Leaflet map), `/kos/[id]` + Ask / Report / Book drawers, `/masuk` (email + Google), `/akun/*` (saved, viewings, reviews, write review, settings), header (user, bell, next-viewing reminder) |
| Pages still static (mockup)      | `/` and `/beranda`, `/cari` (AI chat), `/bandingkan`, owner console `/pemilik/*`, admin console `/admin/*`                                                                                                     |
| Email notifications              | **Not built**, waiting for OI-4 (§3.1)                                                                                                                                                                         |

### Tests (all green on the dev database)

| Suite                                                                                       | Result  |
| ------------------------------------------------------------------------------------------- | ------- |
| Unit tests (`pnpm check`)                                                                   | 112/112 |
| Database rules, pgTAP (`supabase/tests`)                                                    | 27/27   |
| Production build (`pnpm build`)                                                             | OK      |
| Live API e2e: me, listings, engagement, verification (OCR down), admin + jobs, tenant pages | 346/346 |

The live e2e scripts create their own data and delete it afterwards. Results above were on the
**dev** project (§4).

## 2. Decisions I made — please confirm or change

I followed the SRD and API contract. Where they did not say, I picked the option below. If you
agree, I will copy them into the SRD / API contract so the docs stay the source of truth.

### 2.1 Open items I answered (with Rafi's OK)

- **OI-1 OpenRouter model:** `openai/gpt-5.6-luna` (tool calling, `data_collection: "deny"` so
  providers may not store or train on the data). It rejects `temperature`, so we no longer send it.
- **OI-5 areas and campuses:** launch scope is UGM only. 20 UGM faculties/schools as campus points
  (coordinates from OpenStreetMap) and 16 kos areas around UGM (Pogung, Sendowo, Sekip, Karangmalang,
  Klebengan, Sagan, Karangwuni, Blimbingsari, Terban, Kuningan, Barek, Samirono, Gejayan, Jakal,
  Kocoran, Condongcatur). Migration `20261201000100_ugm_areas_campuses.sql`. I left out
  "Caturtunggal" because it is a kelurahan that contains several of the others.

### 2.2 API contract changes

- `ListingCard` gained `facilities` and `includedFees` (the card shows "WiFi, Dapur, …" and
  "Udah termasuk listrik, air, WiFi"). Already written into `API_Contract.md` §2.
- ME-01 also returns `phone`, to its owner only (the Settings page shows it).

### 2.3 Behaviour the docs did not specify

- **AI search:** results only from our own search query; model-invented IDs are dropped; prompt
  injection is refused before the model. When nothing matches: budget +10% then +20%, distance +1 km
  then +2 km, then extra requirements are dropped, and the reply says what was loosened. Ranking:
  verified owner → distance → price closest to budget → rating. "Quiet" is not a filter (no data);
  the reply suggests asking the owner. AI filters accept an optional `priceMin`.
- **Admin:** response shapes of the admin list endpoints (ADM-01/02/06/…) are my design. Warning a
  guest's AI log returns 422 (no account to warn). "Warn" never lowers a stricter status. A blocked
  guest gets `403 ACCOUNT_RESTRICTED` from AI search.
- **Listing detail (LST-04):** shows the 5 nearest campuses (plus the chosen one).
- **Seasonal banner (REF-03):** 1 July – 31 August, from the Figma copy.
- **Extra tables:** `ai_guest_blocks` (blocking guests from AI) and `idempotency_keys` (§1.8).
- **Account deletion (ME-05)** runs with the service role (deleting the Supabase Auth user needs it).

### 2.4 UI differences from Figma (data not in the contract)

- Campus filter is a dropdown of the UGM faculties (REF-01), with no per-campus counts.
- Type and distance filters got a "Semua" option (otherwise a picked chip cannot be undone).
- Owner card says "6 kamar, 2 masih kosong" instead of "Pemilik sejak 2018 … balas dalam 2 jam".
- Viewing cards show the area, not the address (the Viewing object has no address).
- "Lihat 12 foto" shows the photo count only; there is no gallery design.

### 2.5 New dependencies

`leaflet` 1.9.4, `react-leaflet` 5.0.0, `@types/leaflet` (Leaflet is in the fixed stack).

## 3. What I need from you

### 3.1 Email provider (OI-4) — blocks email notifications

Email is used for two things: Supabase Auth mails (sign-up verification, password reset; the
built-in Supabase mailer is only for testing, a few mails per hour) and the notification emails in
`API_Contract.md` §3.12 (viewing confirmed, reminders, unconfirmed after 24 h, report outcome,
verification decision, new chat message — each only if the user's setting is on).

1. **Which service?** Resend, Brevo, SendGrid, Postmark or Amazon SES all have a free tier (check
   current quotas on their sites). My suggestion is **Resend**: simplest with Next.js, and it can
   also be Supabase's SMTP for the Auth mails.
2. **Whose account?** Who signs up and keeps the API key.
3. **Sender address?** e.g. `noreply@carikosan.xyz`.
4. **Who manages DNS for the `.xyz` domain?** The provider needs SPF/DKIM records so mail does not
   land in spam, so the domain has to be bought first.

After that: the API key and sender go into `EMAIL_PROVIDER_API_KEY` / `EMAIL_FROM`, I add the mail
adapter to the notification jobs, and Supabase Auth gets the same provider as custom SMTP.

### 3.2 Other open items

| Item  | Question                                                  | Current default               |
| ----- | --------------------------------------------------------- | ----------------------------- |
| OI-2  | OCR confidence threshold                                  | 0.80                          |
| OI-3  | Final rate limits                                         | Contract §1.9 numbers         |
| OI-7  | How long AI query logs are kept                           | Kept, no cleanup job yet      |
| OI-9  | Vercel plan (Hobby vs Pro)                                | Unknown; AI calls take ~4–7 s |
| OI-11 | Reminder times, 2 h lead time, 14-day slot calendar, etc. | As listed in the SRD          |

### 3.3 Deployment

- **Railway:** whole app or only the OCR service? The SRD says the app is on Vercel and only OCR
  is on Railway; I have built for that.
- **Domain:** the exact `.xyz` domain, once bought.
- **First admin account:** admins can only be created by migration/seed (FR-AUTH-03). Which email?
- **Admin pages** `/admin/verifikasi` and `/admin/audit`: is there a Figma design, or should I follow
  the existing admin pages?

## 4. Environments and access

There are two Supabase projects in the `carikosan` organization:

| Project         | Ref                    | Use                                                                                                            |
| --------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| `PAW`           | `ubzgwrkwyjmtnpnbiegh` | **Production.** All migrations applied, no demo data. Google sign-in enabled.                                  |
| `carikosan-dev` | `apgvwfuwdanxpcmjcnxw` | **Development.** Demo data from `scripts/seed-dev.mjs`: 12 kos around UGM, reviews, owners with viewing hours. |

- Ask Rafi for an invite to the Supabase organization; keys are in the dashboard (Project Settings →
  API). Never commit them; `.env*` files are gitignored and a pre-commit hook blocks keys.
- `scripts/seed-dev.mjs --dev-ref=<ref>` refuses to run on production. It writes the demo account
  logins to `.env.dev-accounts.local` (gitignored).
- Google sign-in uses the Google Cloud project `CariKosan` (`carikosan-516414`), still in **Testing**
  mode: only listed test users can sign in. It must be **published** before launch, and the dev
  project has no Google provider yet.

## 5. Before deploy — checklist

- [ ] Owner console and admin console connected to the API (next on my list)
- [ ] `/`, `/beranda`, `/cari`, `/bandingkan` connected
- [ ] Email provider (§3.1)
- [ ] First admin account on production
- [ ] OCR service deployed, `OCR_SERVICE_URL` set
- [ ] Vercel env vars (names in `.env.example`; values from the dashboards, never from the repo)
- [ ] Supabase Vault on production: `app_base_url` and `cron_secret` (README, "Scheduled jobs")
- [ ] Supabase Auth URL configuration: Site URL + redirect URL for the `.xyz` domain
- [ ] Google OAuth app published + `.xyz` redirect
- [ ] OpenRouter credit limit raised (currently low on purpose)
- [ ] Full test run against production after the first deploy

Questions: message Rafi.
