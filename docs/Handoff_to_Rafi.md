# Handoff — from Nalen to Rafi (2 Dec 2026)

Hi Rafi, thanks for `docs/Handoff_to_Nalen.md`. Here are my answers, section by section.

## 1. Your decisions (handoff §2) — all approved

Everything in §2.1–§2.5 is approved as written:

- OI-1: `openai/gpt-5.6-luna` with `data_collection: "deny"`.
- OI-5: UGM-only launch scope, with the 20 faculty points and 16 kos areas.
- Contract changes: `facilities` + `includedFees` on `ListingCard`, and `phone` on ME-01 (owner only).
- AI search behaviour (grounding, relax order, ranking, "quiet" not a filter, optional `priceMin`).
- Admin response shapes, guest-warn → 422, "warn" never lowers a stricter status, blocked guest → `403 ACCOUNT_RESTRICTED`.
- LST-04 shows the 5 nearest campuses, the banner runs 1 July – 31 August, and the new tables `ai_guest_blocks` and `idempotency_keys`.
- ME-05 runs with the service role.
- The UI differences from Figma in §2.4.
- The new dependencies `leaflet`, `react-leaflet` and `@types/leaflet`.

**Please copy these into `SRD - CariKosan.md` and `API_Contract.md`** so the docs stay the source of truth (close OI-1 and OI-5 there too).

## 2. Email provider (OI-4) — Resend, your account

- **Service:** Resend.
- **Account:** you create it and keep the API key. Put it in Vercel as `EMAIL_PROVIDER_API_KEY`; never in the repo.
- **Sender:** `noreply@<our domain>` once the `.xyz` domain is bought (see §4). Until then, use Resend's test sender for development only.
- **DNS:** the SPF/DKIM records wait for the domain. I'll tell you when it's bought.
- Please also set Resend as Supabase Auth's custom SMTP on production once the domain is verified.

## 3. Other open items

| Item  | Decision                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------- |
| OI-2  | Keep **0.80** OCR confidence threshold.                                                               |
| OI-3  | Keep the rate limits in contract §1.9.                                                                |
| OI-7  | Keep AI query logs for **90 days**. Please add a daily `pg_cron` cleanup job that deletes older rows. |
| OI-9  | **Vercel Hobby** for now. Please check the AI routes stay inside Hobby's function duration limit.     |
| OI-11 | Keep all the numeric defaults listed in the SRD.                                                      |

Please mark these as decided in SRD §9.

## 4. Deployment

- **Vercel:** I deploy and manage the Next.js app (frontend + `/api/v1`) on Vercel myself.
- **Railway:** **only the OCR service** (`services/ocr`), as you built it. I'll deploy it after all the work is done.
  - Railway does **not** need any Supabase key. Next.js sends the OCR service a 60-second signed image URL, so the only variable it needs is `OCR_SERVICE_SECRET` (the same value as on Vercel). Railway sets `PORT` itself.
  - After it's up, `OCR_SERVICE_URL` on Vercel points to the Railway URL.
- **Domain:** the `.xyz` domain is **not bought yet**. Keep using the Vercel preview URL; I'll send the domain when I have it (for Supabase Auth URLs, the Google OAuth redirect and Resend DNS).
- **First admin account:** you build it. Pick the admin email, create the account on production through a migration/seed (FR-AUTH-03), and share the login with me privately (never in the repo or an issue).
- **Admin pages `/admin/verifikasi` and `/admin/audit`:** there is no Figma design, so I built the static UI from the SRD in the existing admin style (2 Dec 2026). The queue uses only `AdminVerificationItem` fields (ADM-03); the audit filters match your target types. Please wire them to ADM-03 and ADM-12 with the rest of the admin console.

## 5. Next steps for you

1. Copy §1 and §3 into the SRD and API contract.
2. Connect the owner console and admin console to the API (your next item).
3. Connect `/`, `/beranda`, `/cari`, `/bandingkan`.
4. Add the AI log cleanup job (90 days).
5. Resend account + mail adapter (sender address waits for the domain).
6. Create the first admin account on production (§4).

Questions: message me.
