# StudyNous — buyer overview

## Listing draft

**StudyNous is a pre-revenue, mobile-friendly web workspace for turning study materials and goals into structured learning sessions.** It combines a React/TypeScript client with a Hono API, Neon Postgres and private file storage, and server-side Gemini features.

The codebase includes material upload and analysis, goal-based planning, a Socratic-style study chat, quizzes with explanations, flashcards, focus timing, calendar and progress views. The current planner implementation is being updated to persist multiple topic-linked study steps; confirm the deployed build before showing that flow as live.

This is a web product and demo codebase. It is not currently represented as a published native iOS or Android app. It has no verified account system: profile identity is currently stored in the browser as a UUID. Buyers should treat the current deployment as a demo environment until its data, access controls, uptime, and infrastructure are independently verified.

## Technical shape

- **Client:** React, TypeScript, Vite, Framer Motion, GSAP.
- **API:** Hono endpoints deployed as Neon Functions.
- **Database:** Neon Postgres with SQL migrations in `db/migrations/`.
- **Files:** private Neon Object Storage bucket configured for material uploads.
- **AI:** Google Gemini called server-side; buyers provide their own key and model configuration.
- **Local setup:** see the repository README and `.env.example`.

On 2026-12-26, the local repository passed 29 test files / 176 tests, a production build, and `npm audit` with zero reported vulnerabilities. The build emitted a non-blocking warning for a 571.31 kB JavaScript chunk (178.02 kB gzipped). The live deployment was not checked for this draft.

## Expected buyer setup

A buyer should plan to provision their own repository/hosting setup, Neon project and database, private object-storage configuration, Gemini credentials, and any domain/email services they want. The seller should not transfer secret keys in the listing or demo. Existing provider accounts and production data are not included by default.

## Current limitations to disclose

- Pre-revenue; no revenue or active-user claim is made here.
- No verified user login or account-level deletion flow.
- Browser-generated profile IDs do not authenticate users.
- The API can still read rows with no owner alongside a browser profile, so the current data model does not provide complete cross-profile isolation. Aggregate-only production counts found 34 ownerless materials, 10 goals, 1 flashcard deck, 1 quiz, and 6 sessionless chats. A guarded cleanup removed 126 old sessions and 8 linked chat threads; the remaining rows were preserved.
- The database cleanup was verified by aggregate counts, but the deployed app and its remaining records have not been fully revalidated for this listing draft.
- No native app-store package or published store listing.
- The landing page, public demo link, final recording, current screenshots, and dated operating costs still need to be attached by the seller.

## Listing fields to complete before publication

- Asking price and whether it is negotiable.
- Public demo/landing-page URL and a dated walkthrough video.
- Current screenshots from the exact commit being offered.
- Revenue: **pre-revenue**, unless the seller has dated evidence showing otherwise.
- Users/customers: enter only figures supported by current records; do not count synthetic demo data.
- Monthly operating costs with dated provider evidence.
- Exact transfer inventory and any excluded third-party materials/accounts.
- Handover support duration and response expectations.
