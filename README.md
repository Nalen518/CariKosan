# CariKosan

CariKosan is a web app that helps university students in Yogyakarta find a trustworthy _kos_ (boarding house). Students describe what they want in everyday Bahasa Indonesia, and the AI finds matching kos from the platform's own listings. Owners verify their identity with their KTP, every listing shows the full monthly cost, and only tenants who actually stayed can write a review.

> Phase 1 is a pilot around Universitas Gadjah Mada (UGM). Listings marked **[Contoh]** are demo data, not real kos.

|                              |                                                  |
| ---------------------------- | ------------------------------------------------ |
| **Live app**                 | https://carikosan.xyz                            |
| **API**                      | https://carikosan.xyz/api/v1                     |
| **Team**                     | https://carikosan.xyz/tentang/tim                |
| **Deployment and user demo** | [DEPLOYMENT_AND_DEMO.md](DEPLOYMENT_AND_DEMO.md) |
| **User manual**              | [docs/User_Manual.md](docs/User_Manual.md)       |

## Contents

1. [Background](#1-background)
2. [Our solution](#2-our-solution)
3. [Technology and why we chose it](#3-technology-and-why-we-chose-it)
4. [Try it: guide for lecturers](#4-try-it-guide-for-lecturers)
5. [Purpose of the software](#5-purpose-of-the-software)
6. [Software architecture](#6-software-architecture)
7. [License](#7-license)

## 1. Background

Finding a suitable and trustworthy kos is still hard for Indonesian students. Every year, many of them search on Mamikos, WhatsApp groups, Facebook Marketplace or posters around campus, and these do not always give reliable information.

- **Hidden costs.** Listings often leave out electricity, water, WiFi or cleaning fees, so the real monthly price is only known later.
- **Old photos and fake listings.** Some listings use outdated photos. In worse cases, a fake listing takes a deposit and disappears.
- **Filters don't match how students search.** A student may want "kos putri near FT UGM, around Rp1.5 million, cooking allowed, quiet". Turning that into many dropdowns is hard, especially for new students who do not know the area.
- **Remote decisions.** Many new students choose a kos from another province, with their parents, before they have ever seen it.

Yogyakarta has a large student population from universities such as UGM, UII and UNY, so the demand for student housing is high. Phase 1 starts with UGM.

## 2. Our solution

CariKosan combines a more trustworthy kos marketplace with an AI search that understands everyday Bahasa Indonesia.

| Feature                   | What it does                                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI search                 | The student types what they want. The AI turns it into filters, asks a follow-up question when something is missing, and answers **only from listings our own database returned**     |
| AI comparison             | Compares up to 3 listings side by side and explains the trade-offs                                                                                                                    |
| Filter search and map     | Classic filters (price, gender, facilities, distance to a UGM faculty) and a map, for students who prefer them                                                                        |
| All-in price              | Every listing shows rent plus electricity, water, WiFi and cleaning as one monthly total, with the deposit shown separately                                                           |
| Owner KTP verification    | Owners upload their KTP. OCR reads it and an admin decides. The KTP photo and the NIK, name and date of birth are deleted right after the decision and are never shown publicly       |
| Proof-of-stay reviews     | A tenant can review a kos only after a completed viewing, and the review appears once the owner confirms the stay                                                                     |
| Viewing booking           | Tenants book a viewing in the owner's free hours. Owners confirm, and reminders are sent automatically                                                                                |
| In-app chat               | Tenants and owners chat without sharing phone numbers. Writing a phone number or other contact shows a warning first, and the message is flagged for admins                           |
| Report a listing or owner | Any tenant can report a suspicious listing or owner to the admins                                                                                                                     |
| Owner console             | Owners create listings, upload photos, set viewing hours and answer chats. Content changes go back to admin review before they are live again                                         |
| Admin console             | Admins moderate listings, decide KTP verifications, handle reports, review AI search logs and manage accounts. Every admin action is written to an audit log                          |
| Privacy controls          | Users can download their data or delete their account from Settings. Phone numbers and emails are never shown to other users. See the [privacy policy](https://carikosan.xyz/privasi) |

**Known limits.** Phase 1 covers UGM only (20 faculty and school points, 16 kos areas). There is no in-app payment, so payment is arranged with the owner. The UI is in Bahasa Indonesia only, and there is no native mobile app.

## 3. Technology and why we chose it

### Computer networks

| Technology                                | Why we chose it                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| REST API with JSON over HTTPS (`/api/v1`) | One documented contract ([API_Contract.md](docs/API_Contract.md)) for every endpoint. Errors use the standard RFC 7807 format, so the frontend handles them the same way everywhere  |
| Supabase Realtime                         | Chat messages and notifications appear without reloading the page                                                                                                                    |
| Security headers and rate limits          | No page can be framed by another site. AI search is limited per user, per guest session and per IP address, and chat and reports are limited per user. Limits are stored in Postgres |
| Signed upload URLs                        | Photos and KTP images go straight from the browser to storage, so large files never pass through the API                                                                             |

### Cloud computing

| Technology                         | Why we chose it                                                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel (serverless PaaS)           | Runs the Next.js pages and the API from our GitHub `main` branch, with HTTPS and our domain `carikosan.xyz`. No server to manage                                              |
| Supabase (managed Postgres + Auth) | Postgres with PostGIS for distance search, row level security on every table, email and Google sign-in, file storage (public listing photos, private KTP bucket) and realtime |
| `pg_cron` in Supabase              | Runs the scheduled jobs (viewing reminders, auto-completing viewings, sending emails, cleaning old files and AI logs) without a separate worker                               |
| Railway (container PaaS)           | Runs the OCR service. PaddleOCR is too large for a Vercel function, so it lives in its own Docker container                                                                   |
| Resend                             | Sends notification emails from `carikosan.xyz`                                                                                                                                |

Secrets are kept in environment variables on Vercel, Railway and Supabase Vault, never in the repository. The service-role key and the AI key are only used on the server.

### Artificial intelligence

| Technology                                                            | Why we chose it                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pre-trained language model (`openai/gpt-5.6-luna` through OpenRouter) | It understands everyday Bahasa Indonesia, so students can type what they want. We do not need to train a model                                                                                                                                   |
| Grounded answers                                                      | The model only turns the request into filters and writes the reply. **The listings come from our own database query**, and listing IDs the model invents are dropped. With no exact match, the search loosens budget, then distance, and says so |
| Prompt-injection check and logs                                       | Attempts to make the AI ignore its rules are refused before the model is called. Every AI search is logged for admin review and deleted after 90 days                                                                                            |
| No training on user data                                              | Requests go only to providers that do not collect or train on the data                                                                                                                                                                           |
| PaddleOCR                                                             | Reads the NIK, name and date of birth from a KTP photo to help the admin check it. A person always makes the final decision                                                                                                                      |

### Application

| Technology                                    | Why we chose it                                                                                                                          |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js 16 (App Router), React and TypeScript | Pages and the API live in one project and share types. Strict TypeScript catches mistakes before release                                 |
| Zod schemas in `lib/contracts/`               | The same schemas validate requests on the server and type the data on the client, so both sides follow the API contract                  |
| Tailwind CSS, shadcn/ui and GSAP              | A consistent design built from our own components. Animations respect the reduced-motion setting                                         |
| TanStack Query                                | Caches API data in the browser and keeps it fresh                                                                                        |
| Leaflet and OpenStreetMap                     | A free, open map for showing kos and campuses                                                                                            |
| Vitest, Playwright and pgTAP                  | Unit tests for business rules, end-to-end browser tests, and database tests for the security rules (for example, the re-moderation rule) |

## 4. Try it: guide for lecturers

You only need a browser. The app works on phones and desktops.

> Please use invented details only. Everything you enter is saved in our database.

1. **Search with AI.** Open https://carikosan.xyz and type a request in Bahasa Indonesia, for example _"kos putri dekat FT UGM, budget 1,5 juta, boleh masak"_. Look at the results and how the reply explains them.
2. **Filter and map.** Open **Cari kos** to try the filters and the map, then open a listing to see the all-in price, house rules and nearest campuses.
3. **Sign in as a tenant.** Sign up with email or Google, choose the tenant role, and try saving kos, comparing them, booking a viewing and chatting with the owner. Try writing a phone number in the chat to see the warning.
4. **Sign in as an owner.** With another account, choose the owner role and try creating a listing and starting the KTP verification. Use a sample ID, never a real KTP.
5. **Read how it works.** The **Tentang** pages explain the AI, verification and responsible AI, and **Kebijakan privasi** lists what data we keep.

For a longer walk through with guest, tenant, owner and admin flows, see the [user demo](DEPLOYMENT_AND_DEMO.md#2-user-demo).

### Run it on your computer (optional)

You need Node 22 or newer, pnpm, the Supabase CLI and Docker for the local Supabase stack.

```bash
pnpm install
cp .env.example .env.local      # fill in the values
supabase start                  # starts the local database and prints the keys for .env.local
pnpm dev                        # opens on http://localhost:3000
```

| Command                         | What it does                                                                              |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `pnpm dev`                      | Dev server                                                                                |
| `pnpm build` / `pnpm start`     | Production build / serve                                                                  |
| `pnpm check`                    | Typecheck + lint + format check + unit tests (run before every commit)                    |
| `pnpm test` / `pnpm test:watch` | Vitest unit tests (`*.test.ts` next to the code)                                          |
| `pnpm test:e2e`                 | Playwright E2E (`tests/e2e`). The first time, run `pnpm exec playwright install chromium` |
| `pnpm format`                   | Prettier write                                                                            |

The OCR service (`services/ocr/`) runs separately. See its [README](services/ocr/README.md).

## 5. Purpose of the software

CariKosan helps students:

1. **Search the way they talk**, in everyday Bahasa Indonesia, instead of many dropdowns.
2. **Know the real price** before they visit, with every monthly fee included.
3. **Trust what they see**, through verified owners, moderated listings and reviews from real tenants.
4. **Stay safe and private**, with in-app chat, scam reports, and no phone number or email shown to others.

It also helps honest owners stand out with a verification badge and serious inquiries. CariKosan does not handle payments and does not make the rental decision for the student.

## 6. Software architecture

The browser talks to one Next.js app on Vercel. Only the server can use the service-role key, call the language model or reach the OCR service.

```mermaid
flowchart LR
  subgraph Browser["Student / owner / admin browser"]
    UI["CariKosan pages"]
  end
  subgraph Vercel["Vercel (serverless)"]
    WEB["Next.js pages"]
    API["Route Handlers<br/>/api/v1"]
  end
  subgraph Supabase["Supabase"]
    DB[("Postgres + PostGIS<br/>RLS on every table")]
    AUTH["Auth"]
    ST["Storage<br/>photos / private KTP"]
    RT["Realtime"]
    CRON["pg_cron jobs"]
  end
  OCR["Railway<br/>PaddleOCR service"]
  LLM["OpenRouter<br/>language model"]
  MAIL["Resend<br/>email"]

  WEB -- "pages over HTTPS" --> UI
  UI -- "JSON over HTTPS" --> API
  UI -- "signed uploads" --> ST
  UI -- "live chat" --> RT
  API --> DB
  API --> AUTH
  API -- "filters + reply only" --> LLM
  API -- "KTP image" --> OCR
  API --> MAIL
  CRON -- "internal jobs" --> API
```

### What happens when a student searches with AI

1. The browser sends the message to `POST /api/v1/ai/search`. The API checks the rate limit and refuses prompt-injection attempts.
2. The model turns the message into structured filters, or asks one clarifying question if something important is missing.
3. The API runs the search on our own database. If nothing matches, it loosens the budget, then the distance, then extra requirements.
4. The model writes a short reply about those listings only. Listing IDs that were not in the results are dropped.
5. The search is logged for admin review and deleted after 90 days.

### Repository structure

```
app/
  (public)/            Home, /cari, /kos, /kos/[id], /bandingkan, /tentang, /privasi, /masuk
  (tenant)/akun/       tersimpan, viewing, ulasan, pengaturan
  (owner)/pemilik/     listing, pesan, jadwal, verifikasi
  (admin)/admin/       moderasi, verifikasi, laporan, ai-logs, pengguna, audit
  api/v1/              Route Handlers, one folder per resource in API_Contract.md
components/
  ui/                  shadcn/ui components (generated, owned by us)
  providers.tsx        Client providers (TanStack Query)
lib/
  contracts/           Zod schemas + types shared by client and server
  server/
    http.ts            withApi() and ApiError, errors in RFC 7807 problem+json
    services/          Business rules (one service per domain, unit-tested)
    adapters/          OpenRouter, OCR client, mailer, storage helpers
  supabase/            client.ts (browser), server.ts (session), admin.ts (service role), proxy.ts
  env.ts               Zod-validated environment variables
proxy.ts               Session refresh on every request (Next 16 name for middleware)
supabase/              config.toml, SQL migrations (schema, RLS, pg_cron) and pgTAP tests
services/ocr/          Python FastAPI + PaddleOCR microservice (deployed separately)
scripts/               Admin account and demo data scripts
tests/e2e/             Playwright tests
docs/                  PRD, SRD, API contract, information architecture
```

### Layering rule

A request goes from the Route Handler to a service, then to an adapter, then to the outside system. Route Handlers only check the input with a Zod schema, call one service and shape the response. They are wrapped in `withApi()`. Business rules live in `lib/server/services`, so they can be tested without HTTP.

### Scheduled jobs

Supabase `pg_cron` + `pg_net` call `/api/v1/internal/jobs/*` (migration `20261129001200_cron.sql`). The app URL and the cron secret are read from Supabase Vault, so no secret is in the repo. Until both are set the calls are skipped. Set them once per environment in the Supabase SQL editor, running each line on its own.

```sql
select vault.create_secret('https://<app domain>', 'app_base_url')
```

```sql
select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret')
```

### More documents

The docs are the source of truth, in this order.

| Document                                                                  | What it covers                                                   |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [Software Requirements Document](<docs/SRD - CariKosan.md>)               | Requirements, decisions and open items                           |
| [API contract](docs/API_Contract.md)                                      | Every endpoint, request and response, error code and access rule |
| [Information architecture](docs/CariKosan_Information_Architecture_v2.md) | Architecture, folders and navigation                             |
| [Product Requirements Document](<docs/PRD - CariKosan.pdf>)               | The original product requirements                                |
| [Deployment and user demo](DEPLOYMENT_AND_DEMO.md)                        | How we deploy and a step by step demo                            |
| [User manual](docs/User_Manual.md)                                        | How to use the website                                           |

## 7. License

Required Notice: Copyright (c) 2026 CariKosan (https://github.com/Nalen518/CariKosan)

CariKosan uses the [PolyForm Noncommercial License 1.0.0](LICENSE.md). You may use, change and share it for noncommercial purposes, including study, research and teaching, under the license terms. Commercial use is not covered. Anyone who receives a copy must also receive the license terms or their URL, and the Required Notice above.

This is a summary. [LICENSE.md](LICENSE.md) has the full terms. The AI model, the OCR models, OpenStreetMap data and third-party packages keep their own terms.
