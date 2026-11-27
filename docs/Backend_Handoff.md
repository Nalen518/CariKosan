# Backend handoff — for Rafi

Hi Rafi. The UI mockup is done: all 32 Figma pages are built as static pages with sample text in them.
Your job is to build the backend and connect these pages to real data.
This file tells you what to read, what is already there, and a suggested order of work.

## 1. Read these first, in this order

1. **`docs/SRD - CariKosan.md`**: the requirements. Pay attention to:
   - §2.5 constraints (C-1…C-6)
   - §2.6 decisions D-1…D-9 (already confirmed)
   - §4 functional requirements (`FR-*`), §5 non-functional (`NFR-*`), §6.2 business rules (`BR-*`)
   - §9 open items `OI-*`: these are **not decided yet**. Ask Nalen before building on one.
2. **`docs/API_Contract.md`**: every endpoint (72 in total, index in §4), request/response shapes, errors (RFC 7807), access levels, rate limits, Realtime chat (§5), env vars (§6) and the OCR service contract (§7).
3. **OCR**: read SRD §4.8 (FR-VER-01…09), NFR-SEC-03/04, §5.3 privacy, API Contract §3.11 + §7, and `services/ocr/`. See section 4 below.
4. **`docs/CariKosan_Information_Architecture_v2.md`**: architecture, folders, navigation.
5. **`README.md`**: setup, scripts, folder layout and the layering rule.
6. **`CLAUDE.md` and `AGENTS.md`**: project rules (also apply if you use an AI assistant).
7. `docs/PRD - CariKosan.pdf` is background only. If it differs from the SRD, the SRD wins.

Do **not** build from `docs/CariKosan_LO2_Information_Architecture.pdf`. That is the old React + NestJS design.

If something is unclear or two docs disagree, ask Nalen before writing code. When something new is decided, update the SRD / API contract so the docs stay the source of truth.

## 2. Stack (fixed; ask before changing)

- Next.js 16 App Router + TypeScript strict, on Vercel. API = Route Handlers under `app/api/v1`.
  Next 16 is different from older versions (`proxy.ts` instead of `middleware.ts`, async `params`/`cookies()`, Cache Components on). Read `node_modules/next/dist/docs/` before writing Next code.
- Supabase: Postgres + PostGIS (RLS on every table), Auth (email+password, Google), Storage, Realtime, `pg_cron`.
- Zod schemas in `lib/contracts/`, shared by client and server.
- OpenRouter for the LLM (`OPENROUTER_MODEL`, model not chosen yet: OI-1).
- OCR in a separate Python service (`services/ocr/`).
- Leaflet + OpenStreetMap for maps.

## 3. What is already there

| Area              | State                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| UI pages          | All 32 pages in `app/(public)`, `app/(tenant)`, `app/(owner)`, `app/(admin)`. Static sample data, no API calls yet. List and notes: `docs/UI_Slicing_Checklist.md` |
| API helpers       | `lib/server/http.ts`: `withApi()` + `ApiError` → problem+json (tested)                                                                                             |
| Contracts         | `lib/contracts/common.ts` (uuid, pagination). Add one file per resource.                                                                                           |
| Business rules    | `lib/pricing.ts`: BR-01 monthly total, fee labels, `rupiah()` (tested). Reuse it on the server.                                                                    |
| Supabase clients  | `lib/supabase/server.ts` (user session, RLS; the default), `admin.ts` (service role; only where the contract says), `client.ts` (browser), `proxy.ts`              |
| Env               | `lib/env.ts` (Zod-validated), `.env.example`                                                                                                                       |
| Database          | `supabase/config.toml`, `supabase/migrations/` is **empty**: schema, RLS, PostGIS and `pg_cron` still to write                                                     |
| Service / adapter | `lib/server/services/` and `lib/server/adapters/` are empty                                                                                                        |
| OCR service       | FastAPI skeleton: `/health` and the secret check work, `/v1/ktp/extract` returns `501`                                                                             |
| Tests             | Vitest (`*.test.ts` next to code), Playwright smoke test in `tests/e2e/`                                                                                           |

Layering: Route Handler (parse with Zod, call one service) → `lib/server/services` (rules) → `lib/server/adapters` (OpenRouter, OCR, email, storage). New business rules get a unit test. Run `pnpm check` before every commit.

## 4. OCR (feature F6)

The plan in the SRD is **PaddleOCR** in `services/ocr/` (FastAPI, deployed on e.g. Railway, because it is too big for Vercel). The Next.js side only talks to it through the §7 contract: `POST /v1/ktp/extract` with a 60 s signed image URL, returning `fields` (NIK, name, DOB) and `confidence`.

We are open to another engine (another OCR library, or a free-tier AI vision model) if PaddleOCR is too heavy to host. Rules for any option:

- **Keep the §7 contract.** Swap the engine inside `services/ocr/` only; then nothing in Next.js changes.
- **Privacy comes first (UU PDP, C-5, NFR-SEC-04).** A KTP is the most sensitive data we hold. A hosted/free-tier AI sends the photo to a third party, and many free tiers keep or train on inputs. Only use one whose terms say it does not store or train on the data, and agree it with Nalen first.
- If we change from PaddleOCR, update SRD §2.1, C-2 and API Contract §7 (the `engine` field) so the docs match.
- OCR never rejects anyone. Failure, timeout (30 s) or low confidence (threshold OI-2, default 0.80) → the KTP still goes to the admin queue for manual review (FR-VER-03, NFR-REL-03).
- The image stays in memory. Never write it to disk or log it, and never log the fields.
- Right after the admin decides, delete the KTP image and erase NIK/name/DOB (FR-VER-05). Abandoned uploads are swept after 24 h (JOB-03).

Endpoints: VER-01…03 (owner), ADM-03…05 (admin), JOB-03.

## 5. Pages → endpoints

| Page(s)                                                                   | Endpoints (API Contract)                       |
| ------------------------------------------------------------------------- | ---------------------------------------------- |
| Home `/`, logged-in home `/beranda`                                       | LST-02, REF-03, AI-01                          |
| AI search `/cari`                                                         | AI-01, AI-02                                   |
| Filter search / map `/kos`                                                | LST-01, LST-03, REF-01, REF-02                 |
| Listing detail `/kos/[id]`                                                | LST-04, REV-01, FAV-02/03                      |
| Ask owner, report, book viewing (`/kos/[id]/tanya`, `/lapor`, `/viewing`) | INQ-01, RPT-01, VW-01, VW-02                   |
| Compare `/bandingkan`                                                     | FAV-04, AI-02                                  |
| Sign in `/masuk`                                                          | Supabase Auth directly, ME-03                  |
| Tenant `/akun/*` (saved, viewings, reviews, settings)                     | FAV-01, VW-03/06/07/08, REV-02/03, ME-01…05    |
| Owner `/pemilik/listing*`                                                 | OWN-01…10                                      |
| Owner messages / schedule `/pemilik/pesan`, `/pemilik/jadwal`             | INQ-02…05 + Realtime (§5), VW-04…09, OWN-11/12 |
| Owner verification `/pemilik/verifikasi`                                  | VER-01…03                                      |
| Admin `/admin/*`                                                          | ADM-01…12                                      |
| Notifications (header)                                                    | NTF-01…03                                      |
| Cron jobs                                                                 | JOB-01…04 (`pg_cron`, `CRON_SECRET`)           |

## 6. Suggested order

1. Database: migrations for the SRD §6.1 entities, RLS on every table, PostGIS, seed data (campuses and areas: OI-5).
2. Auth + `/me` (ME-01…05) and roles/statuses (D-2).
3. Listings public + owner (LST, OWN, REF), with BR-01 pricing from `lib/pricing.ts`.
4. Verification + OCR service (VER, ADM-03…05, JOB-03).
5. Viewings, reviews, chat, reports, favorites, notifications.
6. AI search and compare (AI-01/02), grounded **only** in listings from our own query (FR-AI-S-04).
7. Admin moderation, AI logs, audit (ADM-*), and the jobs.

## 7. Non-negotiables

- AI answers use only listings returned by our own query (FR-AI-S-04).
- KTP images and NIK/name/DOB are deleted right after the admin decision and are never logged or shown publicly.
- Never show a user's phone number or email to other users.
- Secrets (service-role key, API keys, `OCR_SERVICE_SECRET`) are server-side only. Never in client code or committed files.
- UI text stays in Bahasa Indonesia.
- Do not add new dependencies or services without asking.

## 8. Open items to ask Nalen about

OI-1 (OpenRouter model), OI-2 (OCR threshold), OI-3 (rate limits), OI-4 (email provider), OI-5 (campus/area seed list), OI-7 (AI log retention), OI-9 (Vercel plan), OI-11 (default numeric limits). Also: the admin verification queue (`/admin/verifikasi`) and audit log (`/admin/audit`) pages have no Figma design yet.

The team branch is `Development`.
