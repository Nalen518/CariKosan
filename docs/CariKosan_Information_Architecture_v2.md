# CariKosan — Web Information Architecture v2 (Next.js + Supabase on Vercel)

|                    |                                                                                                                                                                                                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version**        | 2.0 (draft), 18 November 2026                                                                                                                                                                                     |
| **Replaces**       | `CariKosan_LO2_Information_Architecture.pdf` (React SPA + NestJS API + Socket.IO + Redis/BullMQ + Tesseract)                                                                                                      |
| **Why it changed** | The product will be deployed on **Vercel**, which runs Next.js natively but cannot host long-running servers, WebSockets or job workers. The stack is therefore one Next.js full-stack app plus managed services. |
| **Related**        | `SRD - CariKosan.md` (requirements) · `API_Contract.md` (endpoints — single source of truth for the API)                                                                                                          |

The three LO2 deliverables are kept: **(1) web architecture**, **(2) web API design**, **(3) web navigation**. Diagrams are written in Mermaid so they render on GitHub and stay editable in the repo.

---

## 0. What changed from v1

| Area                 | v1 (PDF)                                        | v2                                                                                         | Reason                                                   |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| App structure        | React SPA + separate NestJS API (2 deployments) | One **Next.js App Router** app: pages + Route Handlers under `/api/v1`                     | Vercel-native, one deploy, shared TypeScript types       |
| Auth                 | Passport JWT + refresh endpoints                | **Supabase Auth** (email+password, Google), cookie session via `@supabase/ssr`             | Managed auth; removes 4 auth endpoints                   |
| Database / ORM       | PostgreSQL + Prisma                             | **Supabase Postgres + PostGIS**, RLS on all tables, typed client from `supabase gen types` | Distance queries and RLS built in                        |
| Files                | S3/MinIO, multipart through API                 | **Supabase Storage**, signed direct uploads                                                | Vercel request-body limit                                |
| Real-time chat       | Socket.IO gateway                               | **Supabase Realtime** (Postgres Changes) + REST send                                       | No WebSockets in Vercel functions                        |
| Cache / rate limit   | Redis (ioredis)                                 | Postgres `rate_limits` table + SQL function                                                | No Redis needed at pilot scale                           |
| Background jobs      | BullMQ on Redis                                 | **Supabase `pg_cron` + `pg_net`** → `/api/v1/internal/jobs/*`                              | No workers on Vercel                                     |
| LLM                  | OpenAI via LangChain.js                         | **OpenRouter** (model chosen later), plain SDK with tool calling                           | Model flexibility                                        |
| OCR                  | tesseract.js in-process                         | **PaddleOCR** microservice (Python/FastAPI on Railway)                                     | Better KTP accuracy; too large for Vercel (250 MB limit) |
| KTP retention        | Deleted after a retention window                | Deleted **right after** the admin decision                                                 | Follows the PRD                                          |
| Maps                 | not specified                                   | **Leaflet + OpenStreetMap**, PostGIS distance                                              | Free, no API key                                         |
| Notifications        | in-app                                          | in-app + email                                                                             | Decision 18 Nov 2026                                     |
| Personas in journeys | Kartika, Rendy                                  | Keisha, Platform Administrator                                                             | Match the PRD                                            |

---

## 1. Web Architecture — UML component view

```mermaid
flowchart TB
  subgraph Browser["Browser — Next.js client components"]
    UI["UI pages<br/>Home · Browse · Listing Detail · Compare<br/>Tenant area · Owner console · Admin console"]
    AIW["AI Search Chat widget<br/>(conversation kept in sessionStorage)"]
    API_C["apiClient<br/>fetch + TanStack Query + Zod schemas"]
    SB_C["Supabase browser client<br/>Auth · Realtime subscribe · signed upload"]
    MAP["Leaflet map"]
    UI --> API_C
    AIW --> API_C
    UI --> SB_C
    UI --> MAP
  end

  subgraph Vercel["Vercel — Next.js app (one deployment)"]
    direction TB
    subgraph Edge["Request layer"]
      MW["proxy.ts (Next 16 middleware)<br/>session refresh · optimistic route redirects"]
      RSC["Server Components / pages<br/>(SSR of public pages, SEO)"]
      RH["Route Handlers /api/v1/*<br/>Zod validation · problem+json errors"]
    end
    subgraph Svc["Application services (lib/server/services)"]
      S_LIST["ListingService<br/>pricing · photos · moderation status"]
      S_SEARCH["SearchService<br/>filters · PostGIS distance · ranking"]
      S_AI["AiSearchService<br/>filter extraction · grounding · compare"]
      S_VIEW["ViewingService<br/>slots · booking · reschedule · stay"]
      S_REV["ReviewService<br/>proof-of-stay rule"]
      S_INQ["InquiryService<br/>threads · contact detection"]
      S_VER["VerificationService<br/>consent · OCR · decision · deletion"]
      S_MOD["ModerationService<br/>queues · user status · audit"]
      S_RPT["ReportService"]
      S_FAV["FavoriteService"]
      S_NTF["NotificationService<br/>in-app + email"]
      S_RL["RateLimiter"]
    end
    subgraph Adp["Adapters (lib/server/adapters)"]
      A_DB["supabaseServer / supabaseAdmin"]
      A_ST["storage (signed URLs)"]
      A_LLM["llm (OpenRouter)"]
      A_OCR["ocrClient"]
      A_MAIL["mailer"]
    end
    MW --> RSC
    MW --> RH
    RH --> Svc
    RSC --> Svc
    Svc --> Adp
  end

  subgraph Supabase["Supabase (managed)"]
    PG[("Postgres + PostGIS<br/>RLS · audit_log · rate_limits")]
    AUTH["Auth<br/>email+password · Google"]
    STO[("Storage<br/>listing-photos (public)<br/>ktp (private)")]
    RT["Realtime<br/>inquiry_messages changes"]
    CRON["pg_cron + pg_net<br/>scheduled jobs"]
  end

  OR["OpenRouter<br/>LLM «external»"]
  OCR["OCR service<br/>FastAPI + PaddleOCR on Railway"]
  MAIL["Email provider «external»"]
  OSM["OpenStreetMap tiles «external»"]

  API_C -- "HTTPS JSON /api/v1" --> RH
  SB_C -- "auth" --> AUTH
  SB_C -- "subscribe (RLS)" --> RT
  SB_C -- "uploadToSignedUrl" --> STO
  MAP -- "tiles" --> OSM
  A_DB -- "SQL / PostgREST" --> PG
  A_ST --> STO
  A_LLM -- HTTPS --> OR
  A_OCR -- "HTTPS + shared secret" --> OCR
  OCR -- "signed GET (60 s)" --> STO
  A_MAIL -- HTTPS --> MAIL
  CRON -- "POST /api/v1/internal/jobs/* (CRON_SECRET)" --> RH
  RT --- PG
```

### 1.1 Structure

- **One Next.js app** on Vercel holds the UI (Server + Client Components) and the REST API (Route Handlers). Public pages (Home, Browse, Listing Detail, About) are server-rendered for speed and SEO; consoles are client-heavy.
- **Layering is kept from v1**: Route Handlers → application services → adapters → external systems. Route Handlers stay thin (parse with Zod → call one service → map the result). Business rules live only in services, so they can be unit-tested without HTTP.
- **Suggested folders**
  ```
  app/(public)/…            Home, Browse, Listing, Compare, About
  app/(tenant)/akun/…       Saved, Viewings, Reviews, Settings
  app/(owner)/pemilik/…     Listings, Inbox, Calendar, Verification
  app/(admin)/admin/…       Queues, AI logs, Users, Audit
  app/api/v1/**/route.ts    Route Handlers (API_Contract.md)
  lib/contracts/            Zod schemas shared by client and server
  lib/server/services/      Business logic
  lib/server/adapters/      Supabase, storage, OpenRouter, OCR, mail
  supabase/migrations/      SQL, RLS policies, pg_cron jobs
  services/ocr/             Python FastAPI + PaddleOCR (separate deploy)
  ```

### 1.2 Interfaces

| Interface          | Provider          | Consumer                 | Protocol                                              |
| ------------------ | ----------------- | ------------------------ | ----------------------------------------------------- |
| REST API `/api/v1` | Route Handlers    | apiClient, pg_cron       | HTTPS + JSON; Supabase session cookie or Bearer token |
| Auth               | Supabase Auth     | browser client, proxy.ts | Supabase SDK                                          |
| Chat receive       | Supabase Realtime | browser client           | Secure WebSocket, filtered by RLS                     |
| File upload        | Supabase Storage  | browser client           | Signed upload URL from the API                        |
| OCR                | OCR microservice  | VerificationService      | HTTPS + shared secret (API Contract §7)               |
| LLM                | OpenRouter        | AiSearchService          | HTTPS, OpenAI-compatible, tool calling                |

### 1.3 Key flows

**AI conversational search (F1, F2)**

```mermaid
sequenceDiagram
  participant W as AI chat widget
  participant R as POST /api/v1/ai/search
  participant AI as AiSearchService
  participant L as OpenRouter
  participant S as SearchService
  participant DB as Postgres
  W->>R: messages[] + previous filters + sessionId
  R->>R: Zod validate · rate limit · account status
  R->>AI: search(input)
  AI->>L: extract filters (tool call) / or ask clarification
  L-->>AI: { filters } | { clarification }
  alt clarification needed
    AI-->>W: type=clarification, ≥2 options
  else filters ready
    AI->>S: query(filters)
    S->>DB: SQL + PostGIS (active listings only)
    DB-->>S: rows (maybe relaxed retry)
    AI->>L: write summary using ONLY these rows
    L-->>AI: reply text
    AI->>AI: strip listing IDs not in rows (grounding)
    AI-->>W: type=results, filters, relaxed[], results[]
  end
  AI->>DB: insert ai_query_logs (classification, model, latency)
```

**OCR-assisted KTP verification (F6)**

```mermaid
sequenceDiagram
  participant O as Owner (browser)
  participant API as Next.js API
  participant ST as Storage (ktp, private)
  participant OCR as PaddleOCR service
  participant DB as Postgres
  participant A as Admin
  O->>API: POST /verification/ktp/upload-url
  API-->>O: signed upload URL
  O->>ST: upload KTP image
  O->>API: POST /verification/ktp {path, consent:true}
  API->>OCR: /v1/ktp/extract {signed GET URL 60 s}
  OCR->>ST: download (memory only)
  OCR-->>API: nik, name, dob, confidence (or error)
  API->>DB: save encrypted fields, status=pending_review
  A->>API: GET /admin/verifications/{id}
  API-->>A: fields + confidence + signed image URL (≤5 min)
  A->>API: PATCH …/decision {approve|reject, rationale}
  API->>DB: decision + owner.verified + audit_log
  API->>ST: delete KTP image
  API->>DB: null encrypted NIK/name/DOB
```

**Dependency rule:** arrows only point downward (UI → API → services → adapters → external). The browser touches Supabase directly only for auth, Realtime receive and signed uploads.

---

## 2. Web API Design — API map

The full contract (request/response shapes, errors, rules) is in **`API_Contract.md`**. This map shows the 72 endpoints in 14 groups, with access level and PRD feature.

```mermaid
mindmap
  root((CariKosan API<br/>/api/v1))
    Me
      ME-01 GET /me · Auth
      ME-02 PATCH /me · Auth
      ME-03 POST /me/role · Auth
      ME-04 GET /me/export · Auth
      ME-05 DELETE /me · Auth
    Reference
      REF-01 GET /campuses · Public
      REF-02 GET /areas · Public
      REF-03 GET /site/banner · Public
    Listings public
      LST-01 GET /listings · F4
      LST-02 GET /listings/featured · F5
      LST-03 GET /listings/map · F4
      LST-04 GET /listings/id · F5
    Listings owner
      OWN-01 GET /listings/mine · F12
      OWN-02 POST /listings · F12
      OWN-03 GET /listings/id/edit · F12
      OWN-04 PATCH /listings/id · F12
      OWN-05 POST /listings/id/submit · F12 F13
      OWN-06 PATCH /listings/id/status · F12
      OWN-07 POST /listings/id/photos/upload-urls · F12
      OWN-08 POST /listings/id/photos · F12
      OWN-09 PATCH /listings/id/photos/order · F12
      OWN-10 DELETE /listings/id/photos/pid · F12
      OWN-11 GET /owner/availability · F8
      OWN-12 PUT /owner/availability · F8
    AI
      AI-01 POST /ai/search · F1 F2 · rate-limited
      AI-02 POST /ai/compare · F3 · rate-limited
    Favorites
      FAV-01 GET /favorites · F11
      FAV-02 PUT /favorites/listingId · F11
      FAV-03 DELETE /favorites/listingId · F11
      FAV-04 GET /compare · F11
    Viewings
      VW-01 GET /listings/id/slots · F8
      VW-02 POST /viewings · F8
      VW-03 GET /viewings/mine · F8
      VW-04 GET /viewings/calendar · F8
      VW-05 PATCH /viewings/id/confirm · F8
      VW-06 PATCH /viewings/id/cancel · F8
      VW-07 POST /viewings/id/reschedule · F8
      VW-08 PATCH /viewings/id/reschedule · F8
      VW-09 PATCH /viewings/id/outcome · F7 F8
      VW-10 POST /viewings/id/stay · F7
    Reviews
      REV-01 GET /listings/id/reviews · F7
      REV-02 POST /listings/id/reviews · F7
      REV-03 GET /reviews/mine · F7
    Inquiries
      INQ-01 POST /inquiries · F9
      INQ-02 GET /inquiries · F9
      INQ-03 GET /inquiries/id/messages · F9
      INQ-04 POST /inquiries/id/messages · F9
      INQ-05 PATCH /inquiries/id/read · F9
      Realtime inquiry channel · F9
    Reports
      RPT-01 POST /reports · F10
      RPT-02 GET /reports/mine · F10
    Verification
      VER-01 POST /verification/ktp/upload-url · F6
      VER-02 POST /verification/ktp · F6
      VER-03 GET /verification/status · F6
    Notifications
      NTF-01 GET /notifications
      NTF-02 PATCH /notifications/id/read
      NTF-03 PATCH /notifications/read-all
    Admin
      ADM-01 GET /admin/listings/pending · F13
      ADM-02 PATCH /admin/listings/id/moderation · F13
      ADM-03 GET /admin/verifications · F6
      ADM-04 GET /admin/verifications/id · F6
      ADM-05 PATCH /admin/verifications/id/decision · F6
      ADM-06 GET /admin/reports · F10
      ADM-07 PATCH /admin/reports/id/resolution · F10
      ADM-08 GET /admin/ai-logs · F14
      ADM-09 PATCH /admin/ai-logs/id/action · F14
      ADM-10 GET /admin/users · F13
      ADM-11 PATCH /admin/users/id/status · F13
      ADM-12 GET /admin/audit-log · F13
    Internal jobs
      JOB-01 viewing-reminders · F8
      JOB-02 unconfirmed-viewings · F8
      JOB-03 storage-sweep · F6
      JOB-04 complete-viewings · F7 F8
```

### 2.1 API conventions (summary)

| Concern       | Design                                                                                  |
| ------------- | --------------------------------------------------------------------------------------- |
| Base URL      | `/api/v1`, Next.js Route Handlers                                                       |
| Format        | JSON; files go straight to Supabase Storage with signed URLs                            |
| Auth          | Supabase session (cookie) or `Authorization: Bearer`                                    |
| Access levels | Public, Public·RL, Auth, Tenant, Owner (own data only), Admin, Participant, Internal    |
| Lists         | `?page=&pageSize=` (default 20, max 50), `?sort=`                                       |
| Errors        | RFC 7807 problem+json with a `code` field; 400/401/403/404/409/422/429/502/503          |
| Rate limits   | Postgres-backed, on AI, chat and reports                                                |
| Real time     | Supabase Realtime on `inquiry_messages` (RLS-filtered)                                  |
| Docs          | Zod schemas in `lib/contracts` are the source; OpenAPI can be generated from them later |

### 2.2 Resource groups → pages

| Group             | #            | Features          | Used by pages                                                      |
| ----------------- | ------------ | ----------------- | ------------------------------------------------------------------ |
| Me                | 5            | —                 | Settings (incl. download data, delete account), onboarding, header |
| Reference         | 3            | F4, Home          | Filter Search, Listing Editor, Home banner                         |
| Listings (public) | 4            | F4, F5            | Home, Filter Search, Map View, Listing Detail                      |
| Listings (owner)  | 12           | F8, F12           | My Listings, Listing Editor, Viewing Calendar (availability)       |
| AI                | 2            | F1, F2, F3        | AI chat (Home, Browse), Compare                                    |
| Favorites         | 4            | F11               | Saved Listings, Compare                                            |
| Viewings          | 10           | F7, F8            | Book Viewing, My Viewings, Viewing Calendar                        |
| Reviews           | 3            | F7                | Listing Detail → Reviews, Write Review, My Reviews                 |
| Inquiries         | 5 + Realtime | F9                | Ask Owner, Inquiries Inbox, Inquiry Thread                         |
| Reports           | 2            | F10               | Report Listing, (My reports in Settings)                           |
| Verification      | 3            | F6                | Verification Status                                                |
| Notifications     | 3            | F8, F10, others   | Header bell                                                        |
| Admin             | 12           | F6, F10, F13, F14 | All Admin Console pages                                            |
| Internal jobs     | 4            | F6, F7, F8        | — (scheduled)                                                      |

All 14 PRD features are reached by at least one endpoint. The proof-of-stay rule (F7) works in three steps: the viewing becomes `completed` automatically after its time (JOB-04; the owner may change it to `no_show` via VW-09) → the tenant can submit a review, which stays hidden (REV-02) → the owner confirms the stay (VW-10), which publishes it.

---

## 3. Web Navigation — UML state view

Each state is a page. Transitions are `event [guard] / action`. URLs use Indonesian paths for users; the API stays in English.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Home

  state "Public — no login" as Public {
    Home: Home (/)<br/>AI chat hero · featured · banner
    AIResults: AI Search Results (/cari)<br/>chat · ranked results
    Filter: Filter Search (/kos)<br/>price · area · gender · facilities · distance
    MapV: Map View (/kos?view=peta)
    Detail: Listing Detail (/kos/[id])<br/>tabs Overview | Reviews
    Compare: Compare (/bandingkan)<br/>table + AI compare
    About: About (/tentang)<br/>AI search · verification · responsible AI
    Login: Login / Register (/masuk)

    Home --> AIResults: submitQuery
    AIResults --> AIResults: refineQuery / answerClarification
    Home --> Filter: openFilters
    AIResults --> Filter: openAsFilters
    Home --> Detail: selectFeatured
    AIResults --> Detail: selectResult
    Filter --> Detail: selectListing
    Filter --> MapV: showMap
    MapV --> Filter: showList
    MapV --> Detail: selectPin
    Detail --> Compare: addToCompare
    AIResults --> Compare: askToCompare
    Detail --> Login: protectedAction [not logged in]
    Login --> Detail: loginSuccess / return to previous page (H*)
  }

  state "Tenant area — [role = tenant]" as Tenant {
    Book: Book Viewing<br/>pick slot
    Ask: Ask Owner<br/>thread · realtime
    Report: Report Listing<br/>reason · submit
    Saved: Saved Listings (/akun/tersimpan)
    MyView: My Viewings (/akun/viewing)<br/>upcoming · past · reschedule
    Write: Write Review<br/>after completed viewing
    MyRev: My Reviews (/akun/ulasan)<br/>pending / published
    Settings: Settings (/akun/pengaturan)<br/>profile · notifications · my reports · download data · delete account

    Book --> MyView: confirmSlot / request sent
    MyView --> Write: writeReview [viewing completed]
    Write --> MyRev: submitReview / hidden until stay confirmed
  }

  Detail --> Book: bookViewing [tenant]
  Detail --> Ask: askOwner [tenant]
  Detail --> Report: reportListing [tenant]
  Saved --> Compare: compareSelected

  state "Owner console — [role = owner]" as Owner {
    MyList: My Listings (/pemilik/listing)<br/>status · moderation note
    Editor: Listing Editor<br/>steps — details → photos → all-in price → rules
    Inbox: Inquiries Inbox (/pemilik/pesan)<br/>unread first
    Thread: Inquiry Thread<br/>reply in real time
    Cal: Viewing Calendar (/pemilik/jadwal)<br/>confirm · reschedule · mark no-show · confirm stay · weekly hours
    Verif: Verification Status (/pemilik/verifikasi)<br/>consent → upload KTP → status

    MyList --> Editor: create / edit
    Editor --> MyList: submit [valid, ≥3 photos] / Pending Review
    Inbox --> Thread: openThread
  }

  state "Admin console — [role = admin]" as Admin {
    ModQ: Listing Moderation Queue
    VerQ: Owner Verification Queue<br/>OCR fields + confidence
    VerR: Verification Review<br/>KTP photo beside OCR data
    RepQ: Reported Listings
    AILog: AI Query Logs<br/>filter · review · act
    Users: User Management<br/>warn · restrict · suspend · restore
    Audit: Audit Log

    VerQ --> VerR: selectRecord
    VerR --> VerQ: decide [rationale] / badge updated, KTP deleted
  }

  Home --> MyList: ownerConsole [role = owner]
  Home --> ModQ: adminConsole [role = admin]
```

### 3.1 Global navigation (available from every state)

- Logo → Home · "Tentang" → About · "Masuk" → Login/Register (guests only).
- Account menu [tenant] → Saved Listings · My Viewings · My Reviews · Settings.
- "Konsol Pemilik" [owner] · "Konsol Admin" [admin].
- Notification bell [logged in] → the linked page of each notification.
- Logout → Home · browser Back → previous state.
- Inside each console, the sidebar tabs link every sub-page to every other one (`switchTab`).
- `proxy.ts` (Next.js 16 name for middleware) refreshes the session and may redirect logged-out users to `/masuk?next=…`. The real role check happens in each console layout and every Route Handler (Next docs: Proxy must not be the only auth gate).

### 3.2 Coverage of the PRD sitemap

Every sitemap page has a state. Sections within one page are one state (Home hero/featured/banner; Listing Detail Overview/Reviews; the three About sections). Six screens are reached through actions rather than menus: Login/Register, Write Review, Listing Editor, Inquiry Thread, Verification Review, and the Google-signup **role onboarding** screen (ME-03). The admin **Audit Log** is new (needed by PRD Story 13 AC3).

### 3.3 Key journeys

| Persona & goal                                  | Path                                                                                                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dinda** books a viewing                       | Home → _submitQuery_ → AI Search Results → _selectResult_ → Listing Detail → _bookViewing [not logged in]_ → Login → _loginSuccess_ → Listing Detail → _bookViewing_ → Book Viewing → _confirmSlot_ → My Viewings |
| **Reza** compares kos near campus               | Home → _openFilters_ → Filter Search → _showMap_ → Map View → _selectPin_ → Listing Detail → _addToCompare_ → Compare                                                                                             |
| **Keisha** asks about guest policy and compares | AI Search Results → _askToCompare_ → Compare (AI follow-up "tamu boleh menginap?") → Listing Detail → _askOwner_ → Ask Owner                                                                                      |
| **Ibu Sri** adds a unit                         | Owner console → My Listings → _create_ → Listing Editor → _submit [valid]_ / Pending Review → My Listings                                                                                                         |
| **Ibu Sri** gets verified                       | Owner console → Verification Status → consent → upload KTP → status "Menunggu review" → (admin approves) → badge on all listings                                                                                  |
| **Admin** verifies an owner                     | Admin console → Owner Verification Queue → _selectRecord_ → Verification Review → _decide [rationale]_ → queue                                                                                                    |
| **Tenant** writes a review                      | My Viewings → _writeReview [viewing completed]_ → Write Review → _submitReview_ → My Reviews ("menunggu konfirmasi") → owner confirms stay → review published                                                     |
