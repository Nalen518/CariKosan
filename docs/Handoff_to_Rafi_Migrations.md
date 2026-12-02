# Handoff — from Nalen to Rafi: apply the security migrations (2 Dec 2026)

Hi Rafi, thanks for the fixes from issue #5. I reviewed them and they are live: the code is on `main` and deployed to `https://carikosan.xyz` (commit `19bcbab`). Error `type` URLs now show `carikosan.xyz`.

**The database part is not confirmed yet.** The code is live, but the two loopholes stay open until the migrations are on `PAW`.

## 1. Apply the two new migrations to `PAW`

| Migration                                       | What it does                                                                                                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261202000300_listing_review_guard.sql`       | Adds `listings.needs_review`. Edits made while a listing is inactive send it back to moderation when the owner turns it on again (OWN-04).          |
| `20261202000400_chat_report_insert_via_api.sql` | Revokes client `insert` on `inquiry_messages` and `reports`, so chat and reports only go through the API (checks, `contains_contact`, rate limits). |

Steps:

1. Run `supabase db push` against `PAW` (ref `ubzgwrkwyjmtnpnbiegh`), or apply the two files in order in the SQL editor.
2. Run `supabase migration list` and check that both versions show on the remote side.
3. Run the pgTAP tests locally (`supabase test db`), including `03_listing_review_guard.test.sql`.

## 2. Quick checks on production after applying

- **Chat and reports still work through the app:** send a chat message and file a report on `carikosan.xyz`. The API now inserts with the service role, so this must still succeed.
- **Direct insert is blocked:** a direct Supabase insert into `inquiry_messages` with a user token now fails with a permission error.
- **Re-moderation:** as an owner, set a listing inactive, change its title, then turn it active again. It must land in `pending_review`, not `active`.

## 3. Sample listings

Production now shows 12 `[Contoh]` sample listings. Fine for testing, but tell me when you plan to remove them before the real launch.

## Note for you and your agent: no Vercel deploys

I own the Vercel project, so **don't deploy to Vercel yourself**: no `vercel --prod`, no Vercel CLI or MCP deploys, and no empty "redeploy" commits. Please give your coding agent the same instruction.

When you have code changes:

1. Push them to `Development` (or open a PR into `main`).
2. Message me that it's ready.
3. I review, merge to `main`, and redeploy.

Database migrations on `PAW` are still yours to apply, as above.

Questions: message me.
