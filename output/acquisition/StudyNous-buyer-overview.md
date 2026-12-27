# StudyNous buyer overview

## Listing draft

**StudyNous is a pre-revenue study-planning and learning workspace that turns a student's materials and goals into structured study work.** It is a mobile-friendly web app, not a published iOS or Android app.

Students can upload and analyze study materials, create goal-based plans, work through session-scoped study chat, review quizzes and flashcards, use a focus timer, and track study activity. The codebase includes a React and TypeScript client, a Hono API, Neon Postgres and private object storage, and server-side Gemini calls.

### Included capabilities

- Study material upload, text extraction, analysis, and topic creation.
- Goal-based planning with topic-linked Learn, Practice, Review, and Focus steps.
- Study chat associated with a selected study session and its materials.
- Quizzes with saved attempts and question explanations.
- Flashcard decks with spaced-review scheduling.
- Focus timer, break flow, calendar work, profile identity, and progress views.
- Source code, SQL migrations, UI assets, and local setup documentation, subject to the final rights inventory.

### Technical shape

- **Client:** React, TypeScript, Vite, Framer Motion, GSAP.
- **API:** Hono endpoints deployed as Neon Functions.
- **Database:** Neon Postgres with versioned SQL migrations in `db/migrations/`.
- **Files:** private Neon Object Storage bucket for study materials.
- **AI:** Google Gemini is called server-side; the buyer provides their own key and model configuration.
- **Local setup:** see the repository README and `.env.example`.

## Current status

- The source supports email/password accounts, email verification by one-time code, password recovery by one-time code, and owner-scoped API access derived from verified Neon JWTs.
- Those Auth settings and owner constraints have **not** been applied to the production project. Migrations `011_account_ownership.sql` and `012_account_deletion_cleanup.sql` and the updated Functions have not been deployed. Do not present the current deployment as having these account protections.
- GitHub Actions run 16 passed on application commit `cae4b93`: clean dependency install, all 31 test files and 187 tests, production build including `neon.ts` type checks, and `npm audit --omit=dev` with 0 vulnerabilities.
- The build reports a 572.72 kB JavaScript chunk before gzip (178.40 kB gzipped), above Vite's 500 kB warning threshold.
- The source includes self-service account deletion with password reauthentication, typed confirmation, owner-scoped database cleanup, and retryable private-object cleanup. Production deployment and the Neon Auth provider's user-deletion setting have not been verified.
- The app is pre-revenue. Do not claim revenue, active users, production uptime, security certification, or mobile-store publication without separate current evidence.

## Existing demo data

The documented one-time cleanup on 2026-12-26 removed 126 old study sessions and 8 linked chat threads. It preserved six sessionless chat threads and other ownerless records. No remaining ownerless chat content was read or removed. Existing records without a verified account owner remain inaccessible to signed-in accounts until individually reviewed; they are not included in a sale by default.

## Expected buyer setup

A buyer should provision a repository and hosting setup, Neon project and database, private object storage, Gemini credentials, and any domain and email services they need. Provider credentials and existing provider accounts are not part of the default transfer. Keep secrets and personal/student data out of any public listing, screenshots, and demo recording.

## Limitations to disclose

- Production Managed Auth, migration 011, and Function redeployment remain release gates.
- Account deletion is implemented in source but has not been enabled and smoke-tested in production.
- Live production account isolation and current deployed product flows have not been smoke-tested for a listing.
- No native app-store package or published store listing exists.
- The public landing page, demo URL, final recording, screenshots, dated operating costs, and final asset-rights inventory still need to be attached.
- No asking price has been established. The owner's $1,000 proceeds target is a goal, not a valuation or a supported asking price.

## Listing fields to complete before publication

- Asking price and whether it is negotiable, after the owner and guardian review the evidence.
- Public demo or landing-page URL and a dated walkthrough video.
- Screenshots from the exact commit being offered, with synthetic data only.
- Revenue: pre-revenue unless dated evidence shows otherwise.
- Users and customers: only figures supported by current records; do not count synthetic demo data.
- Monthly operating costs with dated provider evidence.
- Exact transfer inventory and excluded third-party materials or accounts.
- Handover support duration and response expectations.

## Private marketplace eligibility note

Recheck each platform's current terms before publication. The selected marketplaces impose age limits that block the seller from operating an account at age 15: SideProjectors says children under 16 must not register, while Sell Micro SaaS and StartExus require users to be 18 or older. Do not create or operate an account with false age information or assume a guardian-owned account is an allowed workaround. Get written platform guidance and parent/guardian review first.

References: [SideProjectors Terms](https://www.sideprojectors.com/legal/terms-of-service), [SideProjectors listing rules](https://www.sideprojectors.com/help/what-you-can-list), [Sell Micro SaaS privacy policy](https://sellmicrosaas.com/privacy/), [StartExus Terms](https://www.startexus.com/terms).
