# CariKosan Deployment and User Demo

This file explains how CariKosan is deployed and how to try it as a user. For the background, features and technology, see the [README](README.md).

|                 |                                            |
| --------------- | ------------------------------------------ |
| **Live app**    | https://carikosan.xyz                      |
| **API**         | https://carikosan.xyz/api/v1               |
| **Team**        | https://carikosan.xyz/tentang/tim          |
| **User manual** | [docs/User_Manual.md](docs/User_Manual.md) |
| **Source code** | https://github.com/Nalen518/CariKosan      |

## Contents

1. [Deployment approach](#1-deployment-approach)
2. [User demo](#2-user-demo)

## 1. Deployment approach

We split CariKosan into a few parts and run each one on a managed service that fits it. We do not run or patch any server ourselves.

| Part                     | Where it runs                  | Why we put it there                                                                                                                      |
| ------------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Web pages and the API    | Vercel                         | Next.js pages and the `/api/v1` Route Handlers deploy together from GitHub. Vercel gives us HTTPS, a global CDN and serverless functions |
| Domain                   | Vercel DNS                     | `carikosan.xyz` is bought and managed on Vercel. `www.carikosan.xyz` redirects to it                                                     |
| Database, sign in, files | Supabase (production project)  | Postgres with PostGIS, row level security on every table, email and Google sign in, file storage and realtime chat in one place          |
| Scheduled jobs           | Supabase `pg_cron`             | Reminders, auto complete for viewings, email sending and cleanup run inside the database, so we need no extra worker                     |
| Email                    | Resend                         | Sends notification and sign up emails from `carikosan.xyz`                                                                               |
| KTP reading (OCR)        | Railway, as a Docker container | PaddleOCR is too large for a Vercel function, so it gets its own small service in `services/ocr/`                                        |
| AI model                 | OpenRouter                     | We call a hosted model over HTTPS and only allow providers that do not keep or train on the data                                         |

> **OCR status.** The OCR container is ready in `services/ocr/` but is not deployed on Railway yet. Until it is, KTP verification still works. The owner's photo goes to the admin, who reads it by eye instead of seeing the automatic result.

### How a change goes live

1. We work on the `Development` branch. Every push there gets its own Vercel preview link.
2. Before pushing we run `pnpm check` (types, lint, format and unit tests) and `pnpm build`.
3. When a change is ready, we open a pull request from `Development` into `main`.
4. The project owner reviews and merges it. Vercel then builds `main` and puts it live on `carikosan.xyz`, usually within a minute.
5. We open the live site to check that the change works.

Only the owner merges into `main`. Our Vercel plan only deploys commits made by the project owner, so this rule also keeps every production deploy in one person's hands.

Database changes follow their own path. Each change is a SQL file in `supabase/migrations/`. The backend developer applies new files to the production database with `supabase db push`, and the database tests in `supabase/tests/` check the security rules.

### Settings and secrets

Every secret lives in the settings of the service that uses it and never in the repository.

| Where          | What is stored there                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Vercel         | Supabase keys, the OpenRouter key and model, the KTP encryption key, the cron secret, the Resend key and the OCR address |
| Supabase Vault | The app address and the cron secret, so the scheduled jobs can call the app                                              |
| Supabase Auth  | Allowed sign in addresses, Google sign in and the email (SMTP) settings                                                  |

All server settings are checked together when the app starts (`lib/env.ts`). A missing or wrong value stops the API with a clear error instead of failing later.

Settings that start with `NEXT_PUBLIC_` are built into the pages. After changing one of them we redeploy so the new value is used.

### Security on the live site

- Every page is served over HTTPS.
- No other site can show our pages in a frame, which protects the admin console.
- AI search has rate limits per user, per guest session and per IP address. Chat and reports have limits per user.
- Chat messages and reports can only be written through our API, so its checks cannot be skipped.
- KTP photos sit in a private bucket. The photo and the NIK, name and date of birth are deleted right after the admin decides.

### Run it on your computer

You need Node 22 or newer, pnpm, the Supabase CLI and Docker.

```bash
pnpm install
cp .env.example .env.local      # fill in the values
supabase start                  # starts the local database and prints the keys for .env.local
pnpm dev                        # opens on http://localhost:3000
```

## 2. User demo

This walk through shows the main flows on the live site. It takes about 15 minutes.

> Please use invented details only. Everything you enter is saved in our database. Never upload a real KTP.

The kos marked **[Contoh]** are demo data. Their owners are demo accounts, so nobody will answer a chat or confirm a viewing on them. To see both sides of a booking, use two accounts as shown in Part C.

### Part A. As a guest (no account)

1. Open https://carikosan.xyz.
2. In the search box, type a request in Bahasa Indonesia, for example _"kos putri dekat FT UGM, budget 1,5 juta, boleh masak"_.
3. Look at the reply. The AI shows matching kos, says why they fit and shows the filters it used. If you leave out something important, it asks you a short question first.
4. Try a request with no exact match, for example a very low budget. The reply says what it loosened, such as the budget or the distance.
5. Open **Cari kos** in the top menu. Try the filters, then switch to the map.
6. Open any kos. Check the all in monthly price, the house rules, the nearest campuses and the reviews.
7. Open **Bandingkan**, add two or three kos and ask the AI to compare them.

### Part B. As a tenant

1. Click **Masuk**, then sign up with email or Google. With email, open the confirmation link we send you.
2. Choose **Cari kos** as your role.
3. Tap the heart on a kos to save it. Find it again in **Akun > Tersimpan**.
4. On a kos page, click **Tanya pemilik** and send a message. Then type a phone number in a new message. You get a warning before it is sent.
5. On a kos page, click **Ajukan viewing** and pick a time. Follow it in **Akun > Viewing saya**.
6. On a kos page, click **Laporkan listing ini** to see how reports work.
7. In **Akun > Pengaturan**, try downloading your data.

### Part C. As an owner, with a second account

Use a different browser or a private window so you can stay signed in as the tenant in the first one.

1. Sign up again with another email and choose **Pemilik kos**.
2. Open **Konsol pemilik > Status verifikasi**, agree to the consent text and upload a sample ID picture. The request goes to the admin.
3. Open **Konsol pemilik > Kos saya** and create a listing. Fill in the price breakdown and add at least 3 photos, then submit it. It waits for admin review before anyone can see it.
4. Open **Konsol pemilik > Jadwal viewing** and set your weekly free hours.
5. Once an admin approves the listing, go back to the tenant window, find your kos and book a viewing. Then accept it in **Jadwal viewing** and reply to the tenant in **Konsol pemilik > Pesan masuk**.
6. Set the listing inactive, change its title and set it active again. It goes back to admin review instead of going live, so owners cannot skip moderation.

### Part D. As an admin

Admin accounts are not open for sign up. Ask the team for a demo admin login.

1. Open **Konsol admin**.
2. In **Moderasi listing**, approve or reject the listing from Part C.
3. In **Verifikasi pemilik**, open the KTP request, decide, and see that the photo and personal data are removed after the decision.
4. Check **Laporan** for the report from Part B and **Log AI** for the searches from Part A.
5. Open **Audit log** to see every admin action written down.

### What to look for

- The AI only talks about kos that exist on CariKosan and never makes one up.
- Every kos shows one clear monthly total, so there are no hidden fees.
- Phone numbers and emails are never shown to other users.
- Reviews only come from tenants whose stay the owner confirmed.
- The site works the same on a phone and on a laptop.
