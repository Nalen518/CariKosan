# CariKosan — Software Requirements Document (SRD)

**AI-Verified Kos Discovery Platform · Phase 1 (Yogyakarta pilot)**

|               |                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Version**   | 1.0 (draft)                                                                                                                                                  |
| **Date**      | 18 November 2026                                                                                                                                             |
| **Based on**  | `PRD - CariKosan.pdf` (LO1). All 14 features, their priorities, the 13 user stories and their acceptance criteria are carried over **unchanged in meaning**. |
| **Structure** | Follows ISO/IEC/IEEE 29148 (Software Requirements Specification)                                                                                             |
| **Related**   | `API_Contract.md` (endpoint IDs such as `LST-01`) · `CariKosan_Information_Architecture_v2.md`                                                               |

---

## 1. Introduction

### 1.1 Purpose

This document turns the CariKosan PRD into **testable software requirements** that the development team can build against. Every requirement has an ID (`FR-…`, `NFR-…`, `BR-…`), a priority, the PRD acceptance criterion it comes from, and the API endpoints that implement it.

### 1.2 Scope

CariKosan is a responsive web application that helps university students in Yogyakarta find trustworthy _kos_ (boarding houses). It combines:

- AI conversational search in Bahasa Indonesia, grounded only in platform listings;
- verified listings with a structured all-in price breakdown;
- OCR-assisted KTP verification of owners;
- proof-of-stay reviews, viewing booking, tenant–owner chat and fraud reporting;
- owner and admin consoles.

Phase 1 is limited to Yogyakarta, monthly-rent student kos, and the web (no native apps). Section 6 lists what is out of scope.

### 1.3 Definitions

| Term           | Meaning                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Kos            | Indonesian boarding house, usually rented monthly by students                                                                  |
| Listing        | **One room type in one kos** (e.g. "Kamar AC km dalam — Kos Sri Rejeki"), with its own price and count of available rooms      |
| Tenant         | Prospective tenant (student) — the primary user                                                                                |
| Owner          | Kos owner (_pemilik kos_) who publishes listings                                                                               |
| Admin          | CariKosan operations staff                                                                                                     |
| Guest          | Visitor who is not logged in                                                                                                   |
| KTP / NIK      | Indonesian ID card / 16-digit national ID number on it                                                                         |
| All-in price   | Monthly total = rent + listrik + air + WiFi + kebersihan (fees not included in rent), plus a one-time deposit shown separately |
| Verified owner | Owner whose KTP verification an admin has approved                                                                             |
| Verified stay  | A tenant's stay at a listing that the owner has confirmed after a completed viewing                                            |
| Grounding      | The AI may only state facts that come from listing rows returned by the platform's own database query                          |
| RLS            | Postgres Row Level Security (Supabase)                                                                                         |
| WIB            | Western Indonesia Time, UTC+7 (`Asia/Jakarta`)                                                                                 |

### 1.4 References

1. `PRD - CariKosan.pdf` — Product Requirements Document (LO1)
2. `CariKosan_LO2_Information_Architecture.pdf` — original IA (React + NestJS). Replaced by IA v2.
3. `API_Contract.md` — API contract v1 (Next.js)
4. ISO/IEC/IEEE 29148:2018 — Requirements engineering
5. UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (Indonesian Personal Data Protection Law)
6. WCAG 2.1

### 1.5 Priority scale

`MUST` = phase 1 cannot ship without it · `SHOULD` = phase 1, may slip if time runs out · `COULD` = nice to have. Feature priorities are copied from the PRD; sub-requirements inherit their feature's priority unless stated otherwise.

---

## 2. Overall description

### 2.1 Product perspective

A new, standalone product. Technical context (decided 18 Nov 2026):

| Part           | Technology                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------ |
| Web app + API  | Next.js (App Router, TypeScript) on **Vercel**; REST API as Route Handlers under `/api/v1` |
| Database       | Supabase Postgres + PostGIS, with RLS on all tables                                        |
| Auth           | Supabase Auth — email + password (email verified) and Google OAuth                         |
| File storage   | Supabase Storage — public `listing-photos` bucket, private `ktp` bucket                    |
| Real-time chat | Supabase Realtime (Postgres Changes)                                                       |
| Scheduled jobs | Supabase `pg_cron` + `pg_net` calling internal Next.js endpoints                           |
| LLM            | OpenRouter (the model is still to be chosen — OI-1)                                        |
| OCR            | PaddleOCR in a separate Python (FastAPI) microservice, hosted on Railway                   |
| Maps           | Leaflet + OpenStreetMap tiles                                                              |
| Email          | Transactional email provider (OI-4)                                                        |

### 2.2 Product functions (summary)

| #   | Feature (PRD)                            | Priority |
| --- | ---------------------------------------- | -------- |
| F1  | AI Conversational Search                 | MUST     |
| F2  | AI Clarifying Follow-Up                  | MUST     |
| F3  | AI-Assisted Listing Comparison           | SHOULD   |
| F4  | Traditional Filter Search                | MUST     |
| F5  | Verified Listing with Structured Pricing | MUST     |
| F6  | OCR-Assisted Owner Identity Verification | MUST     |
| F7  | Proof-of-Stay Tenant Review System       | MUST     |
| F8  | Viewing Appointment Booking              | MUST     |
| F9  | In-App Tenant–Owner Inquiry Chat         | SHOULD   |
| F10 | Report Suspicious Listing / Owner        | MUST     |
| F11 | Save Favorites & Side-by-Side Comparison | SHOULD   |
| F12 | Owner Listing Management Console         | MUST     |
| F13 | Admin Moderation & Verification Suite    | MUST     |
| F14 | AI Query Log Review                      | SHOULD   |

Supporting functions that the PRD implies but does not list as features: account & settings (FR-AUTH), home page (FR-HOME), notifications (FR-NOTIF).

### 2.3 User classes and personas

| Class  | Personas (PRD)                                                                                                                         | Main needs                                                            | Access                                 |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------- |
| Guest  | any of the tenant personas before sign-up                                                                                              | Browse, AI search, filter, compare                                    | Public pages, AI search (rate-limited) |
| Tenant | Dinda (18, new student, remote, afraid of scams) · Reza (21, wants fast precise criteria) · Keisha (24, S2, remote, needs comparisons) | Trustworthy info, all-in price, booking, chat, reviews                | Tenant area                            |
| Owner  | Ibu Sri (52, 6 rooms in Sagan, low tech experience)                                                                                    | Verification badge, simple listing management, serious inquiries only | Owner console                          |
| Admin  | Platform administrator                                                                                                                 | Efficient queues, clear escalation, visibility into AI misuse         | Admin console                          |

### 2.4 Operating environment

- Modern evergreen browsers (latest two versions of Chrome, Edge, Safari, Firefox; Chrome for Android; Safari on iOS 16+).
- Mobile-first responsive layout from 360 px width.
- UI language: **Bahasa Indonesia only** (multilingual UI is out of scope).

### 2.5 Design and implementation constraints

- C-1: Deploy target is Vercel; no long-running servers, WebSockets or background workers inside the Next.js app.
- C-2: Vercel function bundle limit is 250 MB, so PaddleOCR must run outside Vercel (separate service).
- C-3: Vercel functions have a small request-body limit, so photo and KTP uploads go directly to Supabase Storage through signed upload URLs.
- C-4: TypeScript in strict mode; request validation with Zod schemas shared between client and server.
- C-5: KTP data handling must comply with UU PDP No. 27/2022 (purpose limitation, consent, deletion).
- C-6: User conversations must not be used to train AI models (PRD out-of-scope item), and the chosen OpenRouter model/provider must not train on the data.

### 2.6 Design decisions (confirmed 18 November 2026)

These fill gaps the PRD leaves open. They were confirmed by the product owner and are built into the API contract.

| ID  | Decision                                                                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-1 | Viewing availability (weekly hours + blocked dates) is set **once per owner** and applies to all their listings.                                                                                                                                                |
| D-2 | Account statuses: `warned` = a notice only; `restricted` = can browse but cannot use AI search, chat, booking, reviews or reports; `suspended` = cannot log in. A guest flagged in AI logs can be blocked from AI search (anon session + hashed IP) for 7 days. |
| D-3 | "Featured verified listings" are picked automatically (verified owner, active, best rating with ≥ 3 reviews, then newest), not hand-curated by an admin.                                                                                                        |
| D-4 | The seasonal availability banner text and dates come from configuration, not an admin screen.                                                                                                                                                                   |
| D-5 | Listings of unverified owners still appear in AI/filter/map results after moderation, marked "Belum diverifikasi"; verified owners rank higher and a "verified only" filter exists.                                                                             |
| D-6 | A listing is one room type; owner verification applies to the owner, not per listing.                                                                                                                                                                           |
| D-7 | A confirmed viewing becomes `completed` automatically after its end time; the owner can change it to `no_show` within 3 days. A review is allowed after a `completed` viewing and stays hidden (`pending_stay`) until the owner confirms the stay.              |
| D-8 | Chat contact details: warn, then allow sending (PRD); the message is flagged for admins. No masking.                                                                                                                                                            |
| D-9 | Settings privacy controls in phase 1 = download my data + delete my account.                                                                                                                                                                                    |

### 2.7 Build decisions (confirmed 2 December 2026)

Made during the backend build where the PRD, this SRD and the API contract were silent, and confirmed by the product owner (Nalen) on 2 December 2026. The API contract has the details.

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-10 | Launch scope is **UGM only**: 20 UGM faculty/school points and 16 kos areas around UGM (OI-5).                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D-11 | AI search answers only from the server's own search results; listing IDs the model invents are dropped, and prompt injection is refused before the model is called. With no exact match it relaxes in this order: budget +10 % then +20 %, distance +1 km then +2 km, then it drops extra requirements, and the reply says what was loosened. Ranking: verified owner, distance, price closest to the budget, rating. "Tenang" is not a filter (there is no data for it); the reply suggests asking the owner. |
| D-12 | Warning an account from a guest's AI log is refused (there is no account); "warn" never lowers a stricter status; a guest blocked from AI search gets `ACCOUNT_RESTRICTED`.                                                                                                                                                                                                                                                                                                                                    |
| D-13 | Listing Detail shows the 5 nearest campuses, plus the one the tenant chose.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D-14 | The seasonal banner (D-4) runs every year from 1 July to 31 August.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D-15 | Notification emails go through Resend (OI-4) and are sent by a 5-minute job (JOB-05). `verification_decided` emails have no switch (owners have no settings screen for it) and are always sent.                                                                                                                                                                                                                                                                                                                |

---

## 3. External interface requirements

### 3.1 User interfaces

- UI-1: Every page in the PRD sitemap (Section 2.1 of the PRD) exists; navigation is defined in IA v2 §3.
- UI-2: The AI chat is the hero on Home and a persistent widget on every Browse page.
- UI-3: Every AI result can also be reached through Filter Search (accessibility fallback).
- UI-4: The Listing Detail page has Overview and Reviews tabs and Book Viewing / Ask Owner / Report actions.
- UI-5: Owner and Admin consoles use a sidebar with tabs for each sub-page.

### 3.2 Software interfaces

| ID   | System                                 | Interface                                                   |
| ---- | -------------------------------------- | ----------------------------------------------------------- |
| SI-1 | Supabase (DB, Auth, Storage, Realtime) | `@supabase/ssr`, `@supabase/supabase-js`                    |
| SI-2 | OpenRouter                             | HTTPS, OpenAI-compatible chat completions with tool calling |
| SI-3 | OCR microservice                       | `POST /v1/ktp/extract` (API Contract §7)                    |
| SI-4 | OpenStreetMap tiles                    | via Leaflet, with the OSM attribution shown                 |
| SI-5 | Email provider                         | HTTPS API (OI-4)                                            |

### 3.3 Communications interfaces

HTTPS only (TLS 1.2+). REST + JSON per `API_Contract.md`. Realtime over Supabase's secure WebSocket.

---

## 4. Functional requirements

Format: **ID — requirement** · _Source_ (PRD story/AC) · _API_ (contract IDs).

### 4.1 FR-AUTH — Accounts and settings (supports all features)

| ID         | Requirement                                                                                                                                                                                                         | Source                                       | API           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------- |
| FR-AUTH-01 | Users can register and log in with email + password (email must be verified before first login) or with Google.                                                                                                     | PRD §1.3                                     | Supabase Auth |
| FR-AUTH-02 | During registration the user picks **Tenant** or **Owner**. Google sign-ups pick their role on a one-time onboarding screen. The role cannot be self-changed later.                                                 | §1.3                                         | ME-03         |
| FR-AUTH-03 | Admin accounts can only be created by seed/migration; no UI or API can assign the admin role.                                                                                                                       | §1.3                                         | —             |
| FR-AUTH-04 | Users can edit display name, private phone number and notification preferences in Settings.                                                                                                                         | Sitemap: My Account → Settings               | ME-01, ME-02  |
| FR-AUTH-05 | A user's phone number and email are never shown to other users.                                                                                                                                                     | Story 8 AC1                                  | all           |
| FR-AUTH-07 | A user can download their personal data (profile, favorites, viewings, reviews, inquiries, reports, notifications, own listings) as a JSON file.                                                                    | Sitemap: Settings "privacy controls", UU PDP | ME-04         |
| FR-AUTH-08 | A user can delete their account. Personal data is erased; reviews and messages remain but are shown as "Pengguna terhapus"; an owner's listings are deactivated and open viewings cancelled with notice to tenants. | Sitemap: Settings "privacy controls", UU PDP | ME-05         |
| FR-AUTH-06 | Protected actions by a guest redirect to Login/Register and return the user to the page they were on after login.                                                                                                   | IA navigation                                | —             |

### 4.2 FR-HOME — Home page

| ID         | Requirement                                                          | Source        | API    |
| ---------- | -------------------------------------------------------------------- | ------------- | ------ |
| FR-HOME-01 | Home shows the AI search chat as the hero element.                   | Sitemap: Home | AI-01  |
| FR-HOME-02 | Home shows up to 8 featured verified listings (rule: D-3).           | Sitemap: Home | LST-02 |
| FR-HOME-03 | Home shows the seasonal availability banner when it is active (D-4). | Sitemap: Home | REF-03 |

### 4.3 FR-AI-S — F1 AI Conversational Search (MUST)

| ID         | Requirement                                                                                                                                                                                                                                                                                                        | Source                                 | API               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ----------------- |
| FR-AI-S-01 | Users (including guests) can type a kos request in natural Bahasa Indonesia, including informal forms ("1,5 juta", "1.5jt", "putri", "dkt FT").                                                                                                                                                                    | Story 1                                | AI-01             |
| FR-AI-S-02 | The system extracts structured filters (gender, area, campus + distance, price ceiling/floor, facilities, cooking allowed, curfew, guest policy) and returns a **ranked** list of active (moderated) listings that match all of them — verified owners ranked first (D-5) — plus a short natural-language summary. | Story 1 AC1                            | AI-01             |
| FR-AI-S-03 | When nothing matches exactly, the system says so clearly, returns the closest matches, and lists **which criteria were relaxed and by how much**.                                                                                                                                                                  | Story 1 AC2                            | AI-01 (`relaxed`) |
| FR-AI-S-04 | **Grounding:** every listing fact in an AI reply must come from the database rows returned for that request. Listing IDs not in the result set are removed from the reply.                                                                                                                                         | F1, PRD scope "AI grounding safeguard" | AI-01             |
| FR-AI-S-05 | Requests that are off-topic or try to override instructions (prompt injection) get a fixed polite refusal and the log is auto-flagged.                                                                                                                                                                             | F14, Persona 5                         | AI-01, ADM-08     |
| FR-AI-S-06 | AI search is rate-limited per user, or per anonymous session + hashed IP for guests (NFR-SEC-06).                                                                                                                                                                                                                  | IA                                     | AI-01             |
| FR-AI-S-07 | Each AI result card links to Listing Detail, and the parsed filters can be opened in Filter Search with one click.                                                                                                                                                                                                 | UI-3                                   | LST-01            |

### 4.4 FR-AI-C — F2 AI Clarifying Follow-Up (MUST)

| ID         | Requirement                                                                                                                                                                                                                                 | Source      | API                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------- |
| FR-AI-C-01 | When a request is ambiguous or incomplete (e.g. "kos yang tenang"), the AI replies with one clarifying question offering **at least two** distinct interpretations as selectable options (e.g. "jauh dari jalan raya" / "jam malam ketat"). | Story 2 AC1 | AI-01 (`clarification`) |
| FR-AI-C-02 | After the user answers, constraints given earlier in the same session (budget, area, gender, etc.) are kept without the user repeating them. The client sends the previous `filters` and the conversation turns with each request.          | Story 2 AC2 | AI-01                   |
| FR-AI-C-03 | The conversation lives only in the browser tab session; the server keeps no chat state between requests (logs excepted, FR-AILOG). Refreshing the page starts a new conversation.                                                           | IA decision | AI-01                   |

### 4.5 FR-AI-CMP — F3 AI-Assisted Listing Comparison (SHOULD)

| ID           | Requirement                                                                                                                                                                                                                    | Source      | API                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | --------------------------- |
| FR-AI-CMP-01 | A user can select 2–3 listings (from results or favorites) and ask "bandingkan". The AI returns a natural-language comparison covering price (all-in), distance, facilities and review score for each listing.                 | Story 3 AC1 | AI-02                       |
| FR-AI-CMP-02 | Follow-up questions about the compared listings (e.g. "mana yang lebih tenang?") are answered **only** from listing data. If the data does not contain the answer, the AI says it does not know and suggests asking the owner. | Story 3 AC2 | AI-02 (`unknownAttributes`) |

### 4.6 FR-FLT — F4 Traditional Filter Search (MUST)

| ID        | Requirement                                                                                                                                                  | Source             | API                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ | ---------------------- |
| FR-FLT-01 | Browse → Filter Search offers filters for price range (all-in), area, gender, facilities, and distance to a selected campus.                                 | Story 4 AC1        | LST-01, REF-01, REF-02 |
| FR-FLT-02 | Results show only listings that match **all** selected criteria.                                                                                             | Story 4 AC1        | LST-01                 |
| FR-FLT-03 | Changing or clearing a filter updates results immediately without a full page reload; filter state is kept in the URL so it can be shared and survives Back. | Story 4 AC2        | LST-01                 |
| FR-FLT-04 | Map View shows the same filtered listings as pins inside the visible map area; clicking a pin opens the listing.                                             | Sitemap: Map View  | LST-03                 |
| FR-FLT-05 | Results can be sorted by all-in price, rating, distance (when a campus is selected) and newest.                                                              | —                  | LST-01                 |
| FR-FLT-06 | All filter controls are keyboard-operable and labelled for screen readers (NFR-A11Y).                                                                        | F4 "accessibility" | —                      |

### 4.7 FR-LST — F5 Verified Listing with Structured Pricing (MUST)

| ID        | Requirement                                                                                                                                                                                                                                                                               | Source               | API            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------- |
| FR-LST-01 | The Overview tab shows: owner verification badge, the structured cost breakdown (rent + listrik + air + WiFi + kebersihan + deposit, each marked _included_ / _fixed_ / _estimate_), the computed monthly all-in total, facilities, house rules, and **at least three** moderated photos. | Story 5 AC1          | LST-04         |
| FR-LST-02 | No fee may be hidden: every fee field is mandatory in the listing form (an owner selects "included" rather than leaving it blank).                                                                                                                                                        | F5 "no hidden fees"  | OWN-02, OWN-04 |
| FR-LST-03 | If the owner is not verified, the badge area shows **"Belum diverifikasi"** with a tooltip explaining what verification means.                                                                                                                                                            | Story 5 AC2          | LST-04         |
| FR-LST-04 | Listing photos shown publicly are only those approved in moderation.                                                                                                                                                                                                                      | F5 "verified photos" | ADM-02         |
| FR-LST-05 | Listing Detail shows the distance to nearby campuses and the approximate location on a map.                                                                                                                                                                                               | Persona Reza         | LST-04         |

### 4.8 FR-VER — F6 OCR-Assisted Owner Identity Verification (MUST)

| ID        | Requirement                                                                                                                                                                                                                                         | Source                       | API            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------- |
| FR-VER-01 | An owner can upload one KTP photo (JPEG/PNG, ≤ 5 MB) from Owner Console → Verification Status after giving explicit consent to the stated purpose.                                                                                                  | Story 11 AC1                 | VER-01, VER-02 |
| FR-VER-02 | OCR extracts NIK, name and date of birth with per-field and overall confidence, and the record is placed in the admin Owner Verification Queue.                                                                                                     | Story 11 AC1                 | VER-02, ADM-03 |
| FR-VER-03 | If OCR fails or confidence is below the threshold (OI-2), the record **still** enters the queue marked for manual review. No owner is rejected because of OCR alone.                                                                                | Story 11 AC2, F6             | VER-02, ADM-04 |
| FR-VER-04 | The admin sees the OCR fields next to the original KTP photo (via a signed URL valid ≤ 5 minutes), the confidence score, and Approve/Reject buttons with a **required** rationale.                                                                  | Story 13 AC1                 | ADM-04, ADM-05 |
| FR-VER-05 | **Right after** the admin decides, the KTP image is deleted from storage and the NIK/name/DOB values are erased. Only status, decision, decision time, admin ID and rationale are kept. Abandoned uploads (never submitted) are deleted after 24 h. | F6, PRD scope                | ADM-05, JOB-03 |
| FR-VER-06 | Once approved, the verified badge appears on **every** listing of that owner with no further action by the owner.                                                                                                                                   | Story 11 AC3                 | LST-*          |
| FR-VER-07 | NIK, name and DOB are never shown publicly, never shown to the owner after submission, and are encrypted at rest until deleted.                                                                                                                     | PRD scope                    | VER-03         |
| FR-VER-08 | Verification is one-time. A rejected owner may resubmit.                                                                                                                                                                                            | PRD scope                    | VER-01         |
| FR-VER-09 | The owner sees their status (none / pending review / approved / rejected with reason).                                                                                                                                                              | Sitemap: Verification Status | VER-03         |

### 4.9 FR-REV — F7 Proof-of-Stay Tenant Review System (MUST)

| ID        | Requirement                                                                                                              | Source      | API            |
| --------- | ------------------------------------------------------------------------------------------------------------------------ | ----------- | -------------- |
| FR-REV-01 | A tenant can submit one review (1–5 stars + text) per listing, only after a `completed` viewing of that listing (D-7).   | F7          | REV-02, JOB-04 |
| FR-REV-02 | A submitted review stays **hidden** from the public until the owner confirms the stay; confirming the stay publishes it. | Story 6 AC2 | REV-02, VW-10  |
| FR-REV-03 | Every public review shows a **"Verified Stay"** badge with the approximate stay period (month–year).                     | Story 6 AC1 | REV-01         |
| FR-REV-04 | The tenant can see all their reviews, including ones waiting for stay confirmation, in My Account → My Reviews.          | Sitemap     | REV-03         |
| FR-REV-05 | Listing ratings (average and count) only count published reviews.                                                        | Story 6     | LST-*, REV-01  |

### 4.10 FR-VIEW — F8 Viewing Appointment Booking (MUST)

| ID         | Requirement                                                                                                                                                                                                                    | Source                    | API                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | --------------------- |
| FR-VIEW-01 | Owners set weekly viewing hours, slot length and blocked dates (D-1). Tenants see free slots on a calendar for the next 14 days.                                                                                               | F8                        | OWN-11, OWN-12, VW-01 |
| FR-VIEW-02 | When a tenant books a slot, the appointment appears in the tenant's My Viewings and the owner's Viewing Calendar **within one minute**, with the chosen time and the inquiry reference if any. A slot cannot be double-booked. | Story 7 AC1, Story 12 AC3 | VW-02, VW-03, VW-04   |
| FR-VIEW-03 | Both parties get reminders before a confirmed viewing (24 h and 2 h before — OI-11), in-app and by email (if enabled).                                                                                                         | F8                        | JOB-01                |
| FR-VIEW-04 | If the owner has not confirmed a booking within 24 hours, the tenant gets an in-app notification recommending up to three alternative free slots.                                                                              | Story 7 AC2               | JOB-02                |
| FR-VIEW-05 | Either party can cancel, or propose a new time that the other party accepts or declines (re-scheduling flow).                                                                                                                  | F8                        | VW-06, VW-07, VW-08   |
| FR-VIEW-06 | After its end time a confirmed viewing becomes `completed` automatically; the owner can change it to `no_show` within 3 days, and can later confirm the stay (FR-REV-02).                                                      | F7, F8                    | JOB-04, VW-09, VW-10  |
| FR-VIEW-07 | The owner confirms a requested viewing from the Viewing Calendar; the tenant is notified (in-app and email if enabled).                                                                                                        | F8, Story 7 AC2           | VW-05                 |

### 4.11 FR-CHAT — F9 In-App Tenant–Owner Inquiry Chat (SHOULD)

| ID         | Requirement                                                                                                                                                                                            | Source       | API                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------------ |
| FR-CHAT-01 | From a listing, a logged-in tenant can open Ask Owner and send a message, which appears in the owner's Inquiries Inbox. Neither party sees the other's phone number or email.                          | Story 8 AC1  | INQ-01, INQ-02           |
| FR-CHAT-02 | New messages appear for the other participant in real time while the thread is open.                                                                                                                   | F9           | INQ-03, INQ-04, Realtime |
| FR-CHAT-03 | When a message contains a phone number or other external contact detail (email, WhatsApp link, social handle), the sender sees a warning about sharing personal contact information before it is sent. | Story 8 AC2  | INQ-04                   |
| FR-CHAT-04 | The Inquiries Inbox lists threads with unread ones at the top, showing an unread indicator and a snippet of the latest message.                                                                        | Story 12 AC2 | INQ-02, INQ-05           |
| FR-CHAT-05 | AI chat and owner chat are visually and technically separate; nothing typed to the owner is sent to the LLM.                                                                                           | F9           | —                        |

### 4.12 FR-RPT — F10 Report Suspicious Listing / Owner (MUST)

| ID        | Requirement                                                                                                                            | Source      | API            |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- |
| FR-RPT-01 | A logged-in tenant can report a listing or owner with a reason code (fake photos, misleading price, owner unresponsive, other + text). | Story 9 AC1 | RPT-01         |
| FR-RPT-02 | A submitted report appears in Admin → Reported Listings immediately.                                                                   | Story 9 AC1 | ADM-06         |
| FR-RPT-03 | When an admin resolves a report, the reporter gets a notification of the outcome.                                                      | Story 9 AC2 | ADM-07, NTF-01 |
| FR-RPT-04 | A tenant can see their own reports and their status.                                                                                   | —           | RPT-02         |

### 4.13 FR-FAV — F11 Save Favorites & Side-by-Side Comparison (SHOULD)

| ID        | Requirement                                                                                                                                                | Source       | API       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------- |
| FR-FAV-01 | A logged-in tenant can save/unsave a listing with one click; saved listings appear in My Account → Saved Listings and persist across sessions and devices. | Story 10 AC1 | FAV-01…03 |
| FR-FAV-02 | Compare shows up to three listings side by side in a table with all-in price, distance to campus, facilities, verification status and review score.        | Story 10 AC2 | FAV-04    |
| FR-FAV-03 | From Compare, the user can ask the AI about the same listings (F3).                                                                                        | F3           | AI-02     |

### 4.14 FR-OWN — F12 Owner Listing Management Console (MUST)

| ID        | Requirement                                                                                                                                                                    | Source          | API                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ----------------------------- |
| FR-OWN-01 | An owner can create a listing with unit details, location pin, photos and the all-in pricing form.                                                                             | Story 12 AC1    | OWN-02, OWN-03, OWN-07…OWN-10 |
| FR-OWN-02 | Pricing is validated: whole Rupiah, rent > 0, fees ≥ 0, every fee has a mode, available rooms ≤ total rooms.                                                                   | F12             | OWN-02, OWN-04                |
| FR-OWN-03 | Submitting a listing puts it in the Admin Listing Moderation Queue with a **"Pending Review"** status visible to the owner. A listing needs at least 3 photos to be submitted. | Story 12 AC1    | OWN-05                        |
| FR-OWN-04 | Editing content of an active listing (price, photos, text, facilities, rules, location) sends it back to moderation; updating only the available-room count does not.          | F12, F13        | OWN-04                        |
| FR-OWN-05 | Owners can activate or deactivate their approved listings, and see the moderation status and any rejection note.                                                               | F12             | OWN-01, OWN-06                |
| FR-OWN-06 | The owner console is simple enough for a low-tech owner: the listing form is split into short steps, with plain Bahasa Indonesia labels and help text on every price field.    | Persona Ibu Sri | —                             |

### 4.15 FR-MOD — F13 Admin Moderation & Verification Suite (MUST)

| ID        | Requirement                                                                                                                                      | Source                   | API                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ---------------------- |
| FR-MOD-01 | Admins have queues for listing moderation, owner verification, reported listings, AI query logs and user management, reachable from one sidebar. | F13, sitemap             | ADM-*                  |
| FR-MOD-02 | An admin can approve or reject a listing; a rejection needs a note, and the owner is notified.                                                   | F13                      | ADM-01, ADM-02         |
| FR-MOD-03 | An admin can warn, restrict, suspend or restore a user account with a required reason (D-2). Admins cannot act on other admins.                  | Sitemap: User Management | ADM-10, ADM-11         |
| FR-MOD-04 | Every admin decision and every view of KTP data is written to an append-only audit trail with actor, time, target and reason.                    | Story 13 AC3             | ADM-12                 |
| FR-MOD-05 | Queues are sorted oldest first and show counts per queue.                                                                                        | Persona 5                | ADM-01, ADM-03, ADM-06 |

### 4.16 FR-AILOG — F14 AI Query Log Review (SHOULD)

| ID          | Requirement                                                                                                                                                                                                                          | Source       | API          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------ |
| FR-AILOG-01 | Every AI request is logged: user ID (or anonymous session ID + hashed IP for guests), timestamp, query text, AI response, parsed filters, result IDs, classification, model and latency.                                             | Story 13 AC2 | AI-01, AI-02 |
| FR-AILOG-02 | Admins can filter logs by date range and classification (normal, flagged, error, out of scope) and see user ID, timestamp, query text and AI response.                                                                               | Story 13 AC2 | ADM-08       |
| FR-AILOG-03 | For a flagged query (e.g. prompt injection, policy violation), an admin marks it reviewed and applies an action (warn, restrict, escalate, dismiss). The user's account state updates and the action is recorded in the audit trail. | Story 13 AC3 | ADM-09       |
| FR-AILOG-04 | The system auto-flags logs that match prompt-injection patterns, are out of scope, or produced an error.                                                                                                                             | F14          | AI-01        |

### 4.17 FR-NOTIF — Notifications (supports F8, F9, F10, F6, F12)

| ID          | Requirement                                                                                                                                                                                                              | Source                   | API       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | --------- |
| FR-NOTIF-01 | All notifications appear in the in-app bell with an unread count; users can mark one or all as read.                                                                                                                     | Story 7 AC2, Story 9 AC2 | NTF-01…03 |
| FR-NOTIF-02 | Email is also sent for viewing confirmations/reminders/unconfirmed alerts, report outcomes, verification decisions and new inquiry messages, each switchable in Settings; all on by default except new inquiry messages. | Decision 18 Nov          | ME-02     |

---

## 5. Non-functional requirements

> The numeric targets below are proposed defaults (not from the PRD) and can be tuned — see OI-10.

### 5.1 Performance

| ID          | Requirement                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------- |
| NFR-PERF-01 | Filter search (LST-01) responds in ≤ 800 ms at p95 server time with 5,000 active listings.   |
| NFR-PERF-02 | AI search (AI-01) returns in ≤ 8 s at p95; the UI shows progress after 300 ms.               |
| NFR-PERF-03 | A booked viewing is visible to both parties within 60 s (Story 7 AC1); target ≤ 5 s.         |
| NFR-PERF-04 | Chat messages reach an open thread within 2 s at p95.                                        |
| NFR-PERF-05 | Home and Listing Detail reach Largest Contentful Paint ≤ 2.5 s on a mid-range phone over 4G. |

### 5.2 Security

| ID         | Requirement                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-SEC-01 | HTTPS everywhere; HSTS enabled.                                                                                                                                    |
| NFR-SEC-02 | RLS on every table. Server-side role checks on every endpoint; never trust a role sent by the client.                                                              |
| NFR-SEC-03 | The `ktp` bucket is private. KTP image URLs are signed and expire in ≤ 5 minutes (admin) / ≤ 60 s (OCR service).                                                   |
| NFR-SEC-04 | OCR fields (NIK, name, DOB) are encrypted at column level until deleted (FR-VER-05). The OCR service never stores images or fields.                                |
| NFR-SEC-05 | The service-role key and all provider secrets exist only in server environment variables.                                                                          |
| NFR-SEC-06 | Rate limits on AI, chat and report endpoints (API Contract §1.9); `429` with `Retry-After`.                                                                        |
| NFR-SEC-07 | LLM prompts separate system instructions from user text; user text is never executed as instructions; outputs are checked against the grounding rule (FR-AI-S-04). |
| NFR-SEC-08 | Uploads are type- and size-checked; filenames are server-generated.                                                                                                |
| NFR-SEC-09 | Protection against OWASP Top 10 (input validation with Zod, output encoding, SameSite cookies, CSRF-safe mutations).                                               |

### 5.3 Privacy (UU PDP No. 27/2022)

| ID          | Requirement                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| NFR-PRIV-01 | Explicit, purpose-specific consent before KTP upload; the consent text and time are stored.                                     |
| NFR-PRIV-02 | Data minimisation: KTP data is deleted right after the decision (FR-VER-05).                                                    |
| NFR-PRIV-03 | Guest IPs are stored only as salted hashes.                                                                                     |
| NFR-PRIV-04 | AI conversations are not used for model training (C-6). AI query logs are kept for 90 days, then deleted by a daily job (OI-7). |
| NFR-PRIV-05 | The About → Responsible AI page explains grounding, logging and what is stored.                                                 |

### 5.4 Reliability and availability

| ID         | Requirement                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| NFR-REL-01 | 99.5 % monthly availability for public pages and the API (excluding provider outages).                                    |
| NFR-REL-02 | If the LLM is unavailable, AI search shows a friendly error and offers Filter Search; the rest of the site keeps working. |
| NFR-REL-03 | If the OCR service is unavailable, the KTP submission is still queued for manual review (FR-VER-03).                      |
| NFR-REL-04 | Scheduled jobs are idempotent and safe to re-run.                                                                         |
| NFR-REL-05 | Daily database backups (Supabase), with point-in-time recovery if the plan allows it.                                     |

### 5.5 Usability and accessibility

| ID          | Requirement                                                                  |
| ----------- | ---------------------------------------------------------------------------- |
| NFR-A11Y-01 | WCAG 2.1 AA for all tenant-facing pages.                                     |
| NFR-A11Y-02 | Every AI-search capability has a non-AI path (Filter Search, Compare table). |
| NFR-A11Y-03 | All copy is in Bahasa Indonesia; prices are formatted as `Rp1.500.000`.      |
| NFR-A11Y-04 | Usable from a 360 px wide screen.                                            |

### 5.6 Maintainability and observability

| ID         | Requirement                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-MNT-01 | Shared Zod schemas in `lib/contracts` are the only definition of request/response shapes.                                                                          |
| NFR-MNT-02 | Database changes go through versioned Supabase migrations.                                                                                                         |
| NFR-MNT-03 | Unit tests for business rules (pricing total, slot generation, review eligibility, contact detection, grounding filter); end-to-end tests for the 13 user stories. |
| NFR-MNT-04 | Structured server logs with request ID; errors are reported to an error tracker. No KTP fields or full chat bodies in logs.                                        |
| NFR-MNT-05 | The LLM model and provider are configuration (`OPENROUTER_MODEL`), not code.                                                                                       |

---

## 6. Data requirements

### 6.1 Main entities

| Entity                | Key fields                                                                                                                                                                                                                       | Notes                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `profiles`            | id (= auth user id), role, role_chosen, status, display_name, phone (private), notification_prefs, verified, verified_at                                                                                                         | One per user                                 |
| `campuses`            | id, name, short_name, location (geography point)                                                                                                                                                                                 | Seeded (OI-5)                                |
| `areas`               | id, name                                                                                                                                                                                                                         | Seeded (OI-5)                                |
| `listings`            | id, owner_id, kos_name, title, description, area_id, address, location (geography point), gender, total_rooms, available_rooms, price fields, facilities[], rules, status, moderation_note, rating_avg, rating_count, timestamps | One room type                                |
| `listing_photos`      | id, listing_id, storage_path, order, approved                                                                                                                                                                                    |                                              |
| `owner_availability`  | owner_id, slot_minutes, weekly (jsonb), blocked_dates[]                                                                                                                                                                          | D-1                                          |
| `viewings`            | id, listing_id, tenant_id, owner_id, start, end, status, pending_reschedule, inquiry_id, stay_confirmed, stay_from, stay_to, note                                                                                                | Unique (owner_id, start) for active statuses |
| `reviews`             | id, listing_id, tenant_id, viewing_id, rating, text, status (`pending_stay`/`published`/`removed`)                                                                                                                               | Unique (listing_id, tenant_id)               |
| `favorites`           | tenant_id, listing_id, created_at                                                                                                                                                                                                | PK (tenant_id, listing_id)                   |
| `inquiries`           | id, listing_id, tenant_id, owner_id, last_message_at                                                                                                                                                                             | Unique (listing_id, tenant_id)               |
| `inquiry_messages`    | id, inquiry_id, sender_id, body, contains_contact, created_at                                                                                                                                                                    | Realtime-enabled                             |
| `inquiry_reads`       | inquiry_id, user_id, last_read_at                                                                                                                                                                                                | Unread counts                                |
| `reports`             | id, reporter_id, target_type, target_id, reason, details, status, outcome, resolved_by, resolved_at                                                                                                                              |                                              |
| `owner_verifications` | id, owner_id, status, storage_path (null after decision), nik_enc, name_enc, dob_enc (null after decision), confidence, ocr_status, consent_at, decided_by, decided_at, rationale                                                |                                              |
| `ai_query_logs`       | id, user_id, anon_session_id, ip_hash, endpoint, query_text, response_text, response_type, parsed_filters, result_ids, classification, flag_reasons, model, latency_ms, reviewed_by, reviewed_at, action                         |                                              |
| `notifications`       | id, user_id, type, title, body, link, read_at, created_at                                                                                                                                                                        |                                              |
| `audit_log`           | id, at, actor_id, action, target_type, target_id, reason, meta                                                                                                                                                                   | Append-only                                  |
| `rate_limits`         | key, window_start, count                                                                                                                                                                                                         |                                              |

### 6.2 Business rules

| ID    | Rule                                                                                                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-01 | `monthlyTotal = rent + Σ amount of fees whose mode ≠ included`. The deposit is shown separately and is not in the monthly total.                                                             |
| BR-02 | Only `active` listings appear in public search, AI results, map, featured and compare.                                                                                                       |
| BR-03 | An owner's `verified` flag is the single source for the badge on all their listings.                                                                                                         |
| BR-04 | A review is public only when `status = published`.                                                                                                                                           |
| BR-05 | A viewing slot is free when it falls inside the owner's weekly hours, is not on a blocked date, does not overlap a `requested`/`confirmed` viewing of that owner, and starts ≥ 2 h from now. |
| BR-06 | `restricted` and `suspended` users cannot perform the write actions listed in D-2.                                                                                                           |
| BR-07 | AI replies may only reference listings returned by the server's query for that request.                                                                                                      |

---

## 7. Traceability matrix — PRD acceptance criteria → requirements → API

| Story / AC                                                 | Requirement(s)                     | Endpoint(s)                            |
| ---------------------------------------------------------- | ---------------------------------- | -------------------------------------- |
| S1 AC1 — NL query returns ranked verified matches          | FR-AI-S-01, FR-AI-S-02, FR-AI-S-04 | AI-01                                  |
| S1 AC2 — no match → message + relaxed criteria             | FR-AI-S-03                         | AI-01                                  |
| S2 AC1 — clarifying question with ≥ 2 interpretations      | FR-AI-C-01                         | AI-01                                  |
| S2 AC2 — prior constraints preserved                       | FR-AI-C-02                         | AI-01                                  |
| S3 AC1 — compare 2–3 on price, distance, facilities, score | FR-AI-CMP-01                       | AI-02                                  |
| S3 AC2 — follow-ups answered from listing data only        | FR-AI-CMP-02                       | AI-02                                  |
| S4 AC1 — filters show only listings matching all           | FR-FLT-01, FR-FLT-02               | LST-01, REF-01, REF-02                 |
| S4 AC2 — clearing a filter updates without reload          | FR-FLT-03                          | LST-01                                 |
| S5 AC1 — badge, cost breakdown, ≥ 3 photos                 | FR-LST-01, FR-LST-02, FR-OWN-03    | LST-04, OWN-05                         |
| S5 AC2 — "Belum diverifikasi" + tooltip                    | FR-LST-03                          | LST-04                                 |
| S6 AC1 — "Verified Stay" badge + period                    | FR-REV-03                          | REV-01                                 |
| S6 AC2 — unverified review hidden                          | FR-REV-01, FR-REV-02               | REV-02, JOB-04, VW-10                  |
| S7 AC1 — booking visible to both within 1 min              | FR-VIEW-02, NFR-PERF-03            | VW-01, VW-02, VW-03, VW-04             |
| S7 AC2 — unconfirmed 24 h → alternatives                   | FR-VIEW-04                         | JOB-02, NTF-01                         |
| S8 AC1 — message to owner inbox, no phone numbers          | FR-CHAT-01, FR-AUTH-05             | INQ-01, INQ-02                         |
| S8 AC2 — warning on contact details                        | FR-CHAT-03                         | INQ-04                                 |
| S9 AC1 — report with reason enters admin queue             | FR-RPT-01, FR-RPT-02               | RPT-01, ADM-06                         |
| S9 AC2 — reporter notified of outcome                      | FR-RPT-03                          | ADM-07, NTF-01                         |
| S10 AC1 — save persists across sessions                    | FR-FAV-01                          | FAV-01, FAV-02, FAV-03                 |
| S10 AC2 — compare table of up to 3                         | FR-FAV-02                          | FAV-04                                 |
| S11 AC1 — KTP upload → OCR fields → admin queue            | FR-VER-01, FR-VER-02               | VER-01, VER-02, ADM-03                 |
| S11 AC2 — OCR failure → manual review, no auto-reject      | FR-VER-03                          | VER-02, ADM-04                         |
| S11 AC3 — badge on every listing after approval            | FR-VER-06                          | ADM-05, LST-04                         |
| S12 AC1 — new listing → moderation, "Pending Review"       | FR-OWN-01, FR-OWN-03               | OWN-02, OWN-05, OWN-07, OWN-08, ADM-01 |
| S12 AC2 — inbox: new on top, unread, snippet               | FR-CHAT-04                         | INQ-02, INQ-05                         |
| S12 AC3 — calendar shows date, slot, inquiry ref           | FR-VIEW-02                         | VW-04                                  |
| S13 AC1 — OCR fields + photo + confidence + rationale      | FR-VER-04                          | ADM-04, ADM-05                         |
| S13 AC2 — filter AI logs by date + classification          | FR-AILOG-01, FR-AILOG-02           | ADM-08                                 |
| S13 AC3 — action on flagged query updates account + audit  | FR-AILOG-03, FR-MOD-04             | ADM-09, ADM-12                         |

**Feature coverage:** F1 → FR-AI-S · F2 → FR-AI-C · F3 → FR-AI-CMP · F4 → FR-FLT · F5 → FR-LST · F6 → FR-VER · F7 → FR-REV · F8 → FR-VIEW · F9 → FR-CHAT · F10 → FR-RPT · F11 → FR-FAV · F12 → FR-OWN · F13 → FR-MOD · F14 → FR-AILOG. All 14 features and all 29 acceptance criteria are covered.

---

## 8. Out of scope for phase 1 (unchanged from PRD §1.4)

Auto-booking or AI-completed transactions · AI negotiation with owners · auto-payment / in-app payments · multilingual UI · roommate matching · fully automated KYC via Dukcapil · native iOS/Android apps · advanced owner analytics · rent contract e-signing · AI-generated listing descriptions · public API for third parties · cross-city aggregation (Yogyakarta only) · loyalty, referrals, gamification · short-term stays (harian, mingguan) · apartments, homestays, hotels, non-student housing · AI training on user conversations.

---

## 9. Open items (need a decision before or during build)

OI-1, OI-2, OI-3, OI-4, OI-5, OI-7, OI-9 and OI-11 were decided by the product owner on 2 December 2026 (see each row). OI-8 and OI-10 stay as written.

| ID    | Item                                                                                                                                                                                                                                                                                                                                                                                                                                             | Default used in the contract until decided |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| OI-1  | Which OpenRouter model (must support tool calling / JSON output and a no-training data policy) — **Decided 2 Dec 2026:** `openai/gpt-5.6-luna` with `data_collection: "deny"` (providers may not store or train on the data). The model rejects `temperature`, so it is not sent.                                                                                                                                                                | —                                          |
| OI-2  | OCR confidence threshold for "low confidence" — **Decided 2 Dec 2026:** keep 0.80 overall.                                                                                                                                                                                                                                                                                                                                                       | —                                          |
| OI-3  | Final rate-limit numbers — **Decided 2 Dec 2026:** keep the limits in API Contract §1.9.                                                                                                                                                                                                                                                                                                                                                         | —                                          |
| OI-4  | Email provider (e.g. Resend) and sender domain — **Decided 2 Dec 2026:** Resend (Rafi's account; the key lives only in Vercel as `EMAIL_PROVIDER_API_KEY`). The sender `noreply@<domain>` and the SPF/DKIM records wait for the `.xyz` domain; Resend also becomes Supabase Auth's custom SMTP on production once the domain is verified.                                                                                                        | —                                          |
| OI-5  | List of campus/faculty points and Yogyakarta area names — **Decided 2 Dec 2026:** UGM only (D-10), migration `20261201000100_ugm_areas_campuses.sql`.                                                                                                                                                                                                                                                                                            | —                                          |
| OI-6  | ~~Chat contact details: warn vs mask~~ — **resolved** as D-8 (warn, then allow).                                                                                                                                                                                                                                                                                                                                                                 | —                                          |
| OI-7  | How long AI query logs are kept — **Decided 2 Dec 2026:** 90 days; a daily `pg_cron` job deletes older rows (migration `20261202000100_ai_log_retention.sql`).                                                                                                                                                                                                                                                                                   | —                                          |
| OI-8  | Persona names: the old IA used "Kartika" and "Rendy", which are not in the PRD. IA v2 uses the PRD names (Keisha; "Platform Administrator").                                                                                                                                                                                                                                                                                                     | PRD names                                  |
| OI-9  | Vercel plan (Hobby vs Pro) — affects function duration for AI calls and team access — **Decided 2 Dec 2026:** Vercel Hobby for now. Hobby allows 300 s per function; the AI routes set `maxDuration = 60` (worst case: two 20 s model calls).                                                                                                                                                                                                    | —                                          |
| OI-10 | Numeric NFR targets (§5)                                                                                                                                                                                                                                                                                                                                                                                                                         | As written                                 |
| OI-11 | Numeric limits chosen as defaults, not from the PRD: reminders 24 h + 2 h before; earliest bookable slot 2 h ahead; slot calendar 14 days; up to 3 alternative slots; no-show window 3 days; photos ≤ 5 MB and ≤ 20 per listing (min 3 is from the PRD); KTP ≤ 5 MB; 8 featured listings; 300 map pins; AI conversation ≤ 20 turns × 1000 chars; guest AI block 7 days; abandoned-upload sweep 24 h — **Decided 2 Dec 2026:** keep all of these. | —                                          |

---

## Appendix A — PRD user stories (reference copy)

1. **Tenant** — describe the ideal kos in Bahasa Indonesia, so I don't have to learn the filters. _AC1:_ "kos putri dekat FT UGM, budget 1,5 juta, bisa masak" returns at least one ranked list of verified listings matching gender, location, price ceiling and cooking allowed. _AC2:_ if nothing matches exactly, show a clear no-match message and suggest the closest listings, explaining which criteria were relaxed. → F1
2. **Tenant** — the chatbot asks clarifying questions when my request is unclear. _AC1:_ "kos yang tenang" → a clarifying question with at least two interpretations ("jauh dari jalan raya" vs "jam malam ketat"). _AC2:_ after answering, prior constraints (budget, area, gender) are kept. → F2
3. **Tenant** — ask the chatbot to compare 2–3 shortlisted kos. _AC1:_ "bandingkan" → natural-language comparison of price, distance, facilities and review score. _AC2:_ follow-ups ("mana yang lebih tenang?") answered only from verified listing info. → F3
4. **Tenant** — use traditional filters without the AI. _AC1:_ price, area, gender, facilities, distance filters show only listings matching all. _AC2:_ clearing a filter re-expands results without a page reload. → F4
5. **Tenant (remote)** — see verified photos, owner badge and all-in cost. _AC1:_ Overview shows badge, cost breakdown (rent + listrik + air + WiFi + kebersihan + deposit) and ≥ 3 verified photos. _AC2:_ unverified owner → "Belum diverifikasi" + tooltip. → F5, F6
6. **Tenant** — read reviews only from verified stays. _AC1:_ each review shows "Verified Stay" with approximate period. _AC2:_ a review that has not passed stay verification is hidden until verified. → F7
7. **Tenant** — book a viewing on the platform. _AC1:_ the booked slot appears in My Viewings and the owner's Viewing Calendar within one minute. _AC2:_ if the owner hasn't confirmed within 24 h, the tenant gets an in-app notification recommending alternative slots. → F8
8. **Tenant** — ask the owner through in-app chat. _AC1:_ message goes to the owner's Inquiries Inbox with no phone numbers visible. _AC2:_ sending a phone number or external contact shows a warning. → F9
9. **Tenant** — report fake or misleading listings. _AC1:_ report with reason (fake photos, misleading price, owner unresponsive, other) enters the admin queue immediately. _AC2:_ reporter is notified of the outcome. → F10
10. **Tenant** — save and compare side by side. _AC1:_ saved listings appear in Saved Listings and persist across sessions. _AC2:_ Compare with up to three saved listings shows price, distance, facilities, verification status and review score. → F11
11. **Owner** — KTP verification through OCR upload. _AC1:_ OCR extracts NIK, name, DOB and forwards them to the admin queue. _AC2:_ OCR failure / low confidence → manual review; no rejection due to OCR alone. _AC3:_ once approved, the badge appears on every listing. → F6
12. **Owner** — manage listings, inbox and calendar. _AC1:_ new listing → moderation queue with "Pending Review" visible. _AC2:_ new inquiries at the top with unread indicator and snippet. _AC3:_ booked viewing appears on the correct date with the time slot and inquiry reference. → F12, F8, F9
13. **Admin** — review OCR data and AI logs. _AC1:_ OCR NIK/name/DOB beside the original KTP photo, confidence score, Approve/Reject with required rationale. _AC2:_ filter AI logs by date range and classification (normal, flagged, error) showing user ID, timestamp, query and response. _AC3:_ action on a flagged query (warn, restrict, escalate) updates the account and is recorded in the audit trail. → F6, F13, F14
