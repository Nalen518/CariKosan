# Handoff — from Nalen to Rafi: before the first deploy (2 Dec 2026)

Hi Rafi, the Vercel side is ready. Please set up the items below **before** I run the first production deploy. Send every secret value to me **privately** (never in the repo, an issue or a PR).

## Where we are

- **Domain:** `carikosan.xyz` is bought and lives on Vercel DNS (team Apabe). I add any DNS record you need.
- **Vercel project:** `carikosan`, production branch `main`, free URL `https://carikosan-five.vercel.app`. Nothing is deployed yet.
- **Split:** Vercel runs the frontend + `/api/v1`. Railway runs only `services/ocr` (after this).

## 1. Supabase production (`PAW`)

1. Confirm every migration in `supabase/migrations/` is applied on `PAW`.
2. **Auth → URL Configuration**:
   - Site URL: `https://carikosan.xyz`
   - Redirect URLs: `https://carikosan.xyz/**` and `https://carikosan-five.vercel.app/**`
3. **Vault**:
   - `app_base_url` = `https://carikosan.xyz`
   - `cron_secret` = a random string of at least 16 characters (the same value goes to Vercel as `CRON_SECRET`)
4. **Google OAuth**: publish the consent screen (the redirect stays the Supabase callback).

## 2. Resend (OI-4)

1. In Resend, add the domain `carikosan.xyz`.
2. Send me the DNS records it shows (SPF/DKIM, and MX if any). I add them on Vercel DNS and tell you, then you click **Verify**.
3. Once verified, create an API key (`re_…`) and send it to me privately.
4. **Supabase PAW → Auth → SMTP**: set Resend as the custom SMTP, sender `noreply@carikosan.xyz`.

Until the key arrives I deploy with `EMAIL_PROVIDER_API_KEY=pending`, so the app runs and simply sends no email (JOB-05 returns `configured: false`).

## 3. First admin account (FR-AUTH-03)

Create the admin on `PAW` (for example `admin@carikosan.xyz`) and send me the login privately.

## 4. Values I need from you (privately)

Every server variable is validated together (`lib/env.ts`), so one missing value breaks every API call.

| Vercel variable                 | From                                   |
| ------------------------------- | -------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | PAW project URL                        |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | PAW anon / publishable key             |
| `SUPABASE_SERVICE_ROLE_KEY`     | PAW service role / secret key          |
| `OPENROUTER_API_KEY`            | your OpenRouter key (with a limit set) |
| `KTP_ENCRYPTION_KEY`            | the key you use for KTP encryption     |
| `CRON_SECRET`                   | the same value as Vault `cron_secret`  |
| `EMAIL_PROVIDER_API_KEY`        | Resend key (step 2)                    |

I set the rest myself: `OPENROUTER_MODEL` (`openai/gpt-5.6-luna`), `EMAIL_FROM` (`CariKosan <noreply@carikosan.xyz>`), `OCR_SERVICE_SECRET`, `RATE_LIMIT_SALT`, and `OCR_SERVICE_URL` (a placeholder until Railway is up).

## Order after this

1. You finish §1–§4 and message me.
2. I deploy to Vercel and attach `carikosan.xyz`.
3. I deploy OCR on Railway and set `OCR_SERVICE_URL`.
4. We test together (sign-up email, Google login, AI search, KTP verification, cron jobs).

Questions: message me.
