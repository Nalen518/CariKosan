# Handoff — from Nalen to Rafi: security fixes (2 Dec 2026)

Hi Rafi, I ran a security audit on the whole repo (code, migrations, `services/ocr`, git history). The good news: no secrets in git, every admin/internal route checks its role or `CRON_SECRET`, every table has RLS, the dangerous SQL functions are revoked from users, and the KTP flow (private bucket, 60 s signed URL, encrypted fields, wiped after the decision, nothing logged) holds.

I already fixed the frontend items on `Development`:

- **Open redirect after login** (`lib/safe-next.ts`): `?next=/%09/evil.com` sent users to `evil.com`, because browsers drop tabs/newlines. Control characters are now rejected, with tests.
- **Security headers** (`next.config.ts`): `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, so nobody can frame the admin console (clickjacking).
- **`shadcn` moved to `devDependencies`**: `pnpm audit --prod` is clean now.

The four items below are backend. Please fix them on `Development`, with a test for each where it applies.

## 1. Must fix — owners can skip moderation (OWN-04)

`private.listings_guard()` (`20261129000200_functions_triggers.sql`) only re-moderates content edits when the listing stays `active → active`. An owner can:

1. set the listing `inactive` (OWN-06),
2. change title / description / price / photos-free fields to anything (no check while inactive),
3. set it `active` again: allowed, so the new content goes live without review.

`kos_name` is also missing from the content check.

**Fix (new migration):** run the content check whenever the new status is `active` and the old status is `active` or `inactive`, and add `kos_name` to the compared fields. Add a pgTAP test for "deactivate → edit → reactivate ⇒ `pending_review`".

## 2. Must fix — guests get unlimited AI calls (contract §1.9)

`lib/server/services/ai.ts:86` limits guests on `ai:guest:${sessionId}:${ipHash}`. `sessionId` comes from the browser, so a script that sends a new UUID each time is never limited, and every call costs OpenRouter credit.

**Fix:** keep the current key and add a second limit on the IP hash alone, e.g. `ai:guest-ip:${ipHash}`, 30 per 10 minutes. Please update `API_Contract.md` §1.9 with the new rule.

## 3. Should fix — chat and report checks can be bypassed

`inquiry_messages` and `reports` grant `insert` to `authenticated` (`20261129000300_rls.sql`). A logged-in user can call Supabase directly with the public anon key and their own token, and:

- post a phone number with `contains_contact = false` (D-8 contact warning and admin flag skipped), and
- skip the API rate limits (30 messages/min, 10 reports/day).

**Fix (pick one, I'd go with A):**

- **A.** Revoke the client `insert` on both tables and insert with the service-role client in `inquiries.ts` / `reports.ts` after the existing checks (the API already holds `admin` in both).
- **B.** Keep the grant but compute `contains_contact` in a `before insert` trigger and do the rate limit in SQL.

Realtime is unaffected: reads still go through RLS.

## 4. Nice to have — error `type` URLs point to a domain we don't own

`lib/server/http.ts:38` builds `https://carikosan.id/errors/...`. We own `carikosan.xyz`, not `.id`. Please switch to `https://carikosan.xyz/errors/...` and update the contract (§1.7).

## Also

- With `.env.local` pointing at the local Supabase, Docker Desktop must be running; otherwise every page logs `db error { message: 'TypeError: fetch failed' }`.
- Still open from issue #4: Supabase Auth URLs, Vault, Resend DNS + key, first admin account.

Questions: message me.
