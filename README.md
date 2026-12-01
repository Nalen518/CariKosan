# CariKosan

AI-verified kos discovery platform for students in Yogyakarta. Next.js 16 (App Router) on Vercel + Supabase.

Docs (source of truth): `docs/SRD - CariKosan.md` → `docs/API_Contract.md` → `docs/CariKosan_Information_Architecture_v2.md`.

## Getting started

Requirements: Node 22+, pnpm, Supabase CLI (and Docker for the local Supabase stack).

```bash
pnpm install
cp .env.example .env.local      # fill in the values
supabase start                  # local Postgres/Auth/Storage; prints the keys for .env.local
pnpm dev                        # http://localhost:3000
```

## Scripts

| Command                         | What it does                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`                      | Dev server                                                                      |
| `pnpm build` / `pnpm start`     | Production build / serve                                                        |
| `pnpm check`                    | Typecheck + lint + format check + unit tests (run before every commit)          |
| `pnpm test` / `pnpm test:watch` | Vitest unit tests (`*.test.ts` next to the code)                                |
| `pnpm test:e2e`                 | Playwright E2E (`tests/e2e`); first run `pnpm exec playwright install chromium` |
| `pnpm format`                   | Prettier write                                                                  |

## Project structure

```
app/
  (public)/            Home, /cari, /kos, /kos/[id], /bandingkan, /tentang, /masuk
  (tenant)/akun/       tersimpan, viewing, ulasan, pengaturan
  (owner)/pemilik/     listing, pesan, jadwal, verifikasi
  (admin)/admin/       moderasi, verifikasi, laporan, ai-logs, pengguna, audit
  api/v1/              Route Handlers — one folder per resource in API_Contract.md
components/
  ui/                  shadcn/ui components (generated, owned by us)
  providers.tsx        Client providers (TanStack Query)
lib/
  contracts/           Zod schemas + types shared by client and server
  server/
    http.ts            withApi() + ApiError → RFC 7807 problem+json
    services/          Business rules (one service per domain, unit-tested)
    adapters/          OpenRouter, OCR client, mailer, storage helpers
  supabase/            client.ts (browser) · server.ts (session) · admin.ts (service role) · proxy.ts
  env.ts               Zod-validated environment variables
proxy.ts               Session refresh on every request (Next 16 name for middleware)
supabase/              config.toml + SQL migrations (schema, RLS, pg_cron)
services/ocr/          Python FastAPI + PaddleOCR microservice (deployed separately)
tests/e2e/             Playwright tests (one per PRD user story)
docs/                  PRD, SRD, API contract, IA
```

## Layering rule

Route Handler → service → adapter → external system. Route Handlers only parse input (Zod), call one service and shape the response. Business rules live in `lib/server/services` so they can be tested without HTTP.

```ts
// app/api/v1/<resource>/route.ts
export const GET = withApi(async (req: Request) => {
  const query = someQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await someService.list(query));
});
```

## Scheduled jobs (JOB-01…04)

Supabase `pg_cron` + `pg_net` call `/api/v1/internal/jobs/*` (migration `20261129001200_cron.sql`). The app URL and the cron secret are read from Supabase Vault, so no secret is in the repo. Until both are set the calls are skipped. Set them once per environment in the Supabase SQL editor:

```sql
select vault.create_secret('https://<app domain>', 'app_base_url');
select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret');
```

The OCR service (`services/ocr/`) is deployed separately; see its README.
