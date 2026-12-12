# CariKosan Deployment Approach

This document explains how CariKosan is deployed. It covers the frontend, the backend and how a change goes from our code to the live site. For the background, features and technology, see the [README](../README.md).

|                 |                                       |
| --------------- | ------------------------------------- |
| **Live app**    | https://carikosan.xyz                 |
| **API**         | https://carikosan.xyz/api/v1          |
| **User manual** | [User_Manual.md](User_Manual.md)      |
| **Source code** | https://github.com/Nalen518/CariKosan |

## Contents

1. [Overview](#1-overview)
2. [Frontend](#2-frontend)
3. [Backend](#3-backend)
4. [How a change goes live](#4-how-a-change-goes-live)
5. [Settings and secrets](#5-settings-and-secrets)
6. [Security on the live site](#6-security-on-the-live-site)
7. [Run it on your computer](#7-run-it-on-your-computer)

## 1. Overview

We split CariKosan into a few parts and run each one on a managed service that fits it. We do not run or patch any server ourselves.

| Part                     | Where it runs                  | Why we put it there                                                                                                  |
| ------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Web pages (frontend)     | Vercel                         | Next.js pages build straight from GitHub. Vercel gives us HTTPS and a global CDN                                     |
| API (backend)            | Vercel serverless functions    | The `/api/v1` Route Handlers live in the same Next.js project, so pages and API always deploy together               |
| Domain                   | Vercel DNS                     | `carikosan.xyz` is bought and managed on Vercel. `www.carikosan.xyz` redirects to it                                 |
| Database, sign in, files | Supabase                       | Postgres with PostGIS, row level security on every table, email and Google sign in, file storage and realtime chat   |
| Scheduled jobs           | Supabase `pg_cron`             | Reminders, auto complete for viewings, email sending and cleanup run inside the database, so we need no extra worker |
| KTP reading (OCR)        | Railway, as a Docker container | PaddleOCR is too large for a Vercel function, so it gets its own small service                                       |
| AI model                 | OpenRouter                     | We call a hosted model over HTTPS and only allow providers that do not keep or train on the data                     |
| Email                    | Resend                         | Sends notification and sign up emails from `carikosan.xyz`                                                           |

## 2. Frontend

The frontend is the set of Next.js pages in `app/`. Students, owners and admins all use the same site.

- **Hosting.** Vercel builds the project from GitHub and serves the pages from its CDN over HTTPS.
- **Build.** Vercel runs `pnpm build`. Pages that do not depend on the signed in user are prerendered at build time, so they load fast. Pages that need the user are rendered on each request.
- **Branches.** The `main` branch is production and goes to `carikosan.xyz`. Every push to `Development` gets its own preview link, so we can check a change before it goes live.
- **Public settings.** Settings that start with `NEXT_PUBLIC_` are built into the pages. After changing one of them we redeploy so the new value is used.
- **Maps.** Leaflet loads map tiles from OpenStreetMap directly in the browser, so maps need no server of ours.
- **Uploads.** Photos and KTP images go straight from the browser to Supabase Storage with a signed upload link from our API. Large files never pass through the API.

## 3. Backend

The backend has several parts. Each one is deployed in its own way.

### API on Vercel

The API is the Route Handlers in `app/api/v1`. They deploy with the pages in the same Vercel build and run as serverless functions.

- Every request goes from the Route Handler to a service in `lib/server/services`, then to an adapter for the outside system.
- Each handler checks its input with a Zod schema and returns errors in one standard format (RFC 7807).
- Slow calls such as AI search and AI compare are allowed to run for up to 60 seconds.
- Only the API holds the service role key, the AI key and the OCR secret. The browser never sees them.

### Database on Supabase

Supabase hosts the Postgres database, sign in, file storage and realtime chat.

- Every database change is a SQL file in `supabase/migrations/`. The backend developer applies new files to the production database with `supabase db push`.
- Row level security is on for every table. The pgTAP tests in `supabase/tests/` check these rules.
- Listing photos sit in a public bucket. KTP photos sit in a private bucket that only the API can read.

### Scheduled jobs

Supabase `pg_cron` calls the API routes under `/api/v1/internal/jobs/` on a timer. These jobs send viewing reminders, complete past viewings, send emails and clean up old files and AI logs. The app address and the cron secret are kept in Supabase Vault, so no secret is in the repository.

### OCR service on Railway

The OCR service in `services/ocr/` is a small Python FastAPI app with PaddleOCR. It reads the NIK, name and date of birth from a KTP photo.

- Railway builds it from the `Dockerfile` in that folder whenever the folder changes on `main`.
- The OCR models are downloaded during the build, so the service never fetches them when it starts.
- The container runs as a normal user, not as root.
- Railway checks `/health` and restarts the service if it fails.
- Only our API can call it, because every request needs a shared secret.
- If the service is ever down, KTP verification still works. The photo goes to the admin, who reads it by eye instead of seeing the automatic result.

### AI and email

The AI model is called through OpenRouter and the email is sent through Resend. Both are hosted services that the API calls over HTTPS with a key kept on Vercel.

## 4. How a change goes live

1. We work on the `Development` branch. Every push there gets its own Vercel preview link.
2. Before pushing we run `pnpm check` (types, lint, format and unit tests) and `pnpm build`.
3. When a change is ready, it is merged from `Development` into `main`.
4. Vercel builds `main` and puts it live on `carikosan.xyz`, usually within a few minutes. If the OCR folder changed, Railway rebuilds the OCR service too.
5. We open the live site to check that the change works.

Only the project owner merges into `main`. Our Vercel plan only deploys commits made by the project owner, so this rule also keeps every production deploy in one person's hands.

Database changes follow their own path. They are applied with `supabase db push` before the code that needs them goes live.

## 5. Settings and secrets

Every secret lives in the settings of the service that uses it and never in the repository.

| Where          | What is stored there                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Vercel         | Supabase keys, the OpenRouter key and model, the KTP encryption key, the cron secret, the Resend key and the OCR address |
| Railway        | The OCR shared secret and the port                                                                                       |
| Supabase Vault | The app address and the cron secret, so the scheduled jobs can call the app                                              |
| Supabase Auth  | Allowed sign in addresses, Google sign in and the email (SMTP) settings                                                  |

All server settings are checked together when the app starts (`lib/env.ts`). A missing or wrong value stops the API with a clear error instead of failing later.

## 6. Security on the live site

- Every page and every call between our services uses HTTPS.
- No other site can show our pages in a frame, which protects the admin console.
- AI search has rate limits per user, per guest session and per IP address. Chat and reports have limits per user.
- Chat messages and reports can only be written through our API, so its checks cannot be skipped.
- KTP photos sit in a private bucket. The photo and the NIK, name and date of birth are deleted right after the admin decides.

## 7. Run it on your computer

You need Node 22 or newer, pnpm, the Supabase CLI and Docker.

```bash
pnpm install
cp .env.example .env.local      # fill in the values
supabase start                  # starts the local database and prints the keys for .env.local
pnpm dev                        # opens on http://localhost:3000
```

The OCR service runs separately. See its [README](../services/ocr/README.md).
