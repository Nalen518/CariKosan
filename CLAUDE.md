# CariKosan — Rules for Claude

## 1. Git and GitHub: the user is the only contributor

- When asked to commit, push, or open a PR, the author is **only the user**. Claude is never listed as a contributor.
- **Never** add `Co-Authored-By: Claude …` (or any other co-author line) to commit messages.
- **Never** add "🤖 Generated with Claude Code" or any mention of Claude/AI to commit messages, PR titles, PR descriptions, code comments, or docs.
- Never change `git config user.name` / `user.email`; commits use the user's own git identity.
- Commit or push only when the user asks for it.

## 2. Read the docs before writing code

Before building or changing any feature, read the matching part of these docs. They are the source of truth, in this order:

1. `docs/SRD - CariKosan.md`: requirements (FR-/NFR-/BR- IDs), decisions D-1…D-9, open items OI-*
2. `docs/API_Contract.md`: every endpoint, request/response shape, error code and access rule (IDs like `LST-01`)
3. `docs/CariKosan_Information_Architecture_v2.md`: architecture, folder layout, navigation
4. `docs/PRD - CariKosan.pdf`: original product requirements (background only; the SRD wins if they differ)

`docs/CariKosan_LO2_Information_Architecture.pdf` is the **old** React + NestJS design and is replaced by IA v2. Do not build from it.

Name the FR / endpoint IDs you are implementing in your plan or reply.

## 3. Ambiguity: ask, never guess

- If a requirement is unclear, missing, or the docs contradict each other, **stop and ask the user** before writing code. Do not invent behaviour, fields, endpoints, limits or UI flows.
- Anything listed under SRD §9 "Open items" (OI-*) is undecided. Ask before relying on it.
- If the code you need does not match the API contract, ask whether to change the code or the contract. Never silently diverge from the contract.
- When the user decides something new, offer to update the SRD / API contract so the docs stay the source of truth.

## 4. Fixed stack (do not swap without asking)

- Next.js App Router + TypeScript (strict), deployed on Vercel; API = Route Handlers under `app/api/v1`.
- Supabase: Postgres + PostGIS (RLS on every table), Auth (email+password, Google), Storage, Realtime, `pg_cron` for jobs.
- Zod schemas in `lib/contracts/` shared by client and server.
- OpenRouter for the LLM (model from `OPENROUTER_MODEL`); PaddleOCR in a separate Python service (`services/ocr/`).
- Leaflet + OpenStreetMap for maps.
- Do not add new dependencies or services without asking.
- **Next.js 16 differs from older versions** (e.g. `proxy.ts` instead of `middleware.ts`, async `params`/`cookies()`, Cache Components on). Before writing Next.js code, read the matching guide in `node_modules/next/dist/docs/`; see `AGENTS.md`.

## 5. Code conventions

- Follow the structure and layering in `README.md`: Route Handler → `lib/server/services` → `lib/server/adapters`.
- Every Route Handler is wrapped in `withApi()` and validates input with a Zod schema from `lib/contracts/`.
- Use the right Supabase client: `server.ts` (user session, RLS) by default; `admin.ts` (service role) only where the API contract says so.
- New business rules get a unit test next to the code (`*.test.ts`).
- Run `pnpm check` before saying a change is done.

## 6. Non-negotiables from the SRD

- AI replies are grounded only in listings returned by our own query (FR-AI-S-04).
- KTP images and NIK/name/DOB are deleted right after the admin decision (FR-VER-05) and never logged or shown publicly.
- Never expose a user's phone number or email to other users.
- Secrets (service-role key, API keys) are server-side only, never in client code or committed files.
- UI text is in Bahasa Indonesia.
