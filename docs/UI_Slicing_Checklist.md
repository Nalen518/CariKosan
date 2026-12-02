# CariKosan — UI slicing checklist

Mockup phase: static UI sliced from Figma ([WEB APP](https://www.figma.com/design/Yhe48ZSXDvJkxV0AZSHNQ3/WEB-APP)). Backend wiring comes later.

Rules for this phase (decided 18 Nov 2026):

- Follow the Figma design as is (desktop 1440). Content, images and fonts come from Figma.
- No mock-data layer: page content is the Figma content, written in the page.
- Icons: Phosphor (`@phosphor-icons/react`), replacing `lucide-react`.
- Map View stays a blank placeholder.
- Scope: pages 01–32 (17–32 added 27 Nov 2026). The "▢ Lo-fi Prototype" page is skipped.

Legend: `[ ]` todo · `[~]` in progress · `[x]` done

## Foundations

- [x] Colour tokens from Figma "Foundations" in `app/globals.css`
- [x] Fonts (Plus Jakarta Sans + DM Serif Display) in `app/layout.tsx`
- [x] Icons: remove `lucide-react`, add Phosphor
- [x] Button restyled to Figma (Primary / Secondary=`outline` / Ghost / Danger=`destructive`, M 40 / L 48)
- [x] Shared parts: Navbar (guest), Footer, Listing Card (verified)
- [x] Listing Card unverified variant ("Belum diverifikasi" + tooltip)
- [x] Navbar tenant variant + viewing reminder, StatusBadge, Drawer, ConsoleShell (owner/admin), AccountTabs, AiHeroBox/AiAskBox
- [ ] Navbar owner variant (when a page needs it)

## Pages

| #   | Figma page           | Route                                         | Status |
| --- | -------------------- | --------------------------------------------- | ------ |
| 01  | Home                 | `/`                                           | [x]    |
| 02  | AI Results           | `/cari`                                       | [x]    |
| 03  | Listing Detail       | `/kos/[id]`                                   | [x]    |
| 04  | Book Viewing         | `/kos/[id]/viewing` (drawer)                  | [x]    |
| 05  | Compare              | `/bandingkan`                                 | [x]    |
| 06  | Login                | `/masuk`                                      | [x]    |
| 07  | Owner Listings       | `/pemilik/listing`                            | [x]    |
| 08  | Owner Verification   | `/pemilik/verifikasi`                         | [x]    |
| 09  | Admin Verification   | `/admin/verifikasi/[id]` (review)             | [x]    |
| 10  | Home (Keisha)        | `/beranda` (logged-in Home until auth exists) | [x]    |
| 11  | Filter Search        | `/kos`                                        | [x]    |
| 12  | Map View (blank map) | `/kos?view=peta` (map blank)                  | [x]    |
| 13  | Ask Owner            | `/kos/[id]/tanya` (drawer)                    | [x]    |
| 14  | Report Listing       | `/kos/[id]/lapor` (drawer)                    | [x]    |
| 15  | Request Sent         | `/kos/[id]/viewing/terkirim` (dialog)         | [x]    |
| 16  | Saved Listings       | `/akun/tersimpan`                             | [x]    |
| 17  | My Viewings          | `/akun/viewing`                               | [x]    |
| 18  | Write Review         | `/akun/ulasan/tulis`                          | [x]    |
| 19  | My Reviews           | `/akun/ulasan`                                | [x]    |
| 20  | Settings             | `/akun/pengaturan`                            | [x]    |
| 21  | About AI Search      | `/tentang`                                    | [x]    |
| 22  | About Verification   | `/tentang/verifikasi`                         | [x]    |
| 23  | About Responsible AI | `/tentang/ai-bertanggung-jawab`               | [x]    |
| 24  | Owner Inbox          | `/pemilik/pesan`                              | [x]    |
| 25  | Owner Calendar       | `/pemilik/jadwal`                             | [x]    |
| 26  | Listing Editor       | `/pemilik/listing/edit`                       | [x]    |
| 27  | Owner Verified       | `/pemilik/verifikasi?status=approved`         | [x]    |
| 28  | Admin Moderation     | `/admin/moderasi`                             | [x]    |
| 29  | Admin Reports        | `/admin/laporan`                              | [x]    |
| 30  | Admin AI Logs        | `/admin/ai-logs`                              | [x]    |
| 31  | Admin Users          | `/admin/pengguna`                             | [x]    |
| 32  | Admin Approved       | `/admin/verifikasi/[id]?status=approved`      | [x]    |

## Later (not in this phase)

- GSAP animation (hero first)
- `/admin/verifikasi` queue (ADM-03) and `/admin/audit` (ADM-12): not in Figma, built from the SRD in the console style (2 Des 2026)
- Mobile layouts (NFR-A11Y-04, 360 px)
- Backend wiring by the API contract

## Figma vs SRD: resolved 19 Nov 2026 (follow the SRD)

1. Login (06): email + password and Google (FR-AUTH-01); register at `/masuk?mode=daftar` with a Tenant/Owner choice (FR-AUTH-02).
2. Report (14): the four RPT-01 reasons only, no photo upload, details required for "Lainnya".
3. Owner verification (08): no "Ganti foto" while pending (VER-01).
4. Admin verification (09): per-field OCR confidence instead of "Data akun" (SRD §6.1 has no NIK/DOB on profiles).
5. Home logged in (10) + Saved (16): no saved searches, recommendations or price/room alerts; Home shows featured verified listings (FR-HOME-02).
6. Filter (11): one campus (LST-01 `campusId`).
7. Admin sidebar: Audit log item added (ADM-12).

## Pages 17–32: where the SRD / API contract was followed over Figma

- 18 review: stars + text only (REV-02). 19: no edit/delete.
- 20 settings: the three ME-02 switches, data download, my reports; no personalisation.
- 21/23 and AI results: AI requests are logged (FR-AILOG-01); unverified owners appear, marked (D-5); no "report AI answer".
- 26 editor: contract fields, a mode per fee, 20 photos max, edited listings hidden until approved.
- 28 moderation: no auto-checks, photo similarity or price diff. 29: RPT-01 reasons, open/resolved only.
- 30: adds "Di luar topik" and "Abaikan". 31: account statuses only, adds restrict/restore.
- 32: nothing from OCR is shown after the decision (FR-VER-05).

Still to check: Home hero copy says the AI searches only KTP-checked owners, which conflicts with D-5.
