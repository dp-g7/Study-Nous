# StudyNous — buyer overview

## Listing draft

**StudyNous is a pre-revenue, mobile-friendly web workspace for turning study materials and goals into structured learning sessions.** It combines a React/TypeScript client with a Hono API, Neon Postgres and private file storage, and server-side Gemini features.

The codebase includes material upload and analysis, goal-based planning, a Socratic-style study chat, quizzes with explanations, flashcards, focus timing, calendar and progress views. The current planner implementation is being updated to persist multiple topic-linked study steps; confirm the deployed build before showing that flow as live.

This is a web product and demo codebase. It is not currently represented as a published native iOS or Android app. The local source now includes Neon Managed Auth email/password sign-in and server-verified account ownership. Those changes have not been enabled or deployed in production; treat the current deployment as a demo until its access controls and infrastructure are independently verified.

## Technical shape

- **Client:** React, TypeScript, Vite, Framer Motion, GSAP.
- **API:** Hono endpoints deployed as Neon Functions.
- **Database:** Neon Postgres with SQL migrations in `db/migrations/`.
- **Files:** private Neon Object Storage bucket configured for material uploads.
- **AI:** Google Gemini called server-side; buyers provide their own key and model configuration.
- **Local setup:** see the repository README and `.env.example`.

On 2026-12-26, the local repository passed 30 test files / 179 tests and a production build. The npm advisory endpoint was unreachable, so dependency vulnerability status is unverified. The build emitted a non-blocking warning for a 572.63 kB JavaScript chunk (178.33 kB gzipped). The live deployment was not checked for these local changes.

## Expected buyer setup

A buyer should plan to provision their own repository/hosting setup, Neon project and database, private object-storage configuration, Gemini credentials, and any domain/email services they want. The seller should not transfer secret keys in the listing or demo. Existing provider accounts and production data are not included by default.

## Current limitations to disclose

- Pre-revenue; no revenue or active-user claim is made here.
- No account-level deletion flow.
- Production has not yet enabled the local source's Managed Auth changes or applied migration 011; the previous deployment's shared ownerless data remains a release blocker until secure accounts are deployed and verified.
- Existing records without an explicit verified-account mapping remain preserved and inaccessible pending an individually reviewed migration. The earlier guarded cleanup removed 126 old sessions and 8 linked chat threads without reading remaining ownerless chat content.
- Upload, Gemini, session creation, chat, quiz, flashcard, and focus-timer flows on the updated live deployment have not been smoke-tested for this listing draft.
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
