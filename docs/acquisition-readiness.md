# StudyNous acquisition readiness

**Reviewed:** 2026-12-26
**Scope:** buyer-marketplace preparation for the existing StudyNous web app. The landing page is being produced separately.

**Owner's target from the provided acquisition plan:** at least $1,000 sale proceeds in roughly 60 days. This is a goal, not a valuation or a public asking price.

## Current product facts

- StudyNous is a React, TypeScript, and Vite web app with a Hono API deployed as Neon Functions, Neon Postgres, private object storage, and server-side Gemini calls.
- The product contains material upload and analysis, goal-based study planning, session-scoped chat, quizzes, flashcards, focus timing, calendar, and progress/profile surfaces.
- The profile identity is a browser-generated UUID sent in `X-StudyNous-Profile-ID`. There is no sign-up, login, verified identity, or account-level deletion flow. This identifier is a demo data partition, not an authentication or security boundary.
- The API still permits rows with `owner_profile_id IS NULL` to be read alongside the active profile's rows, so data isolation remains incomplete. Aggregate-only production counts on 2026-12-26 found 34 ownerless materials, 10 goals, 1 flashcard deck, 1 quiz, and 6 sessionless chats. A guarded cleanup removed 126 old sessions and 8 linked chat threads. No content was read or removed from those remaining ownerless rows.
- The repository has no Android or iOS wrapper, store package, or PWA installation manifest. List it as a web product/demo, not a published mobile app.
- No repository-level `LICENSE` file was found. Confirm ownership and third-party license terms before offering an exclusive source/IP transfer.
- The landing page, public demo URL, final recording, screenshots, current operating-cost figures, and production deployment verification are not part of this repository review.
- The latest local planner change now persists multiple topic-linked Learn/Practice/Review/Focus steps using the existing adaptive planner. It has a focused workflow test, but this local change has not been deployed or checked against the live database in this pass.

## Local verification (2026-12-26)

- `npm test`: 29 test files and 176 tests passed.
- `npm run build`: TypeScript checks and production client build passed. The tracked `dist/` output was regenerated from the current source.
- `npm audit`: 0 low, 0 moderate, 0 high, and 0 critical dependency vulnerabilities after compatible updates to Hono, Zod, Vite, Vitest, and their dependency graph.
- Vite reports the generated JavaScript chunk is 571.31 kB before gzip (178.02 kB gzipped), above its 500 kB warning threshold. The build passes, but initial-load bundle size remains a performance follow-up.
- No deployed health, material-upload, Gemini, or live-database checks were run for this review.

## Buyer listing claims

Safe claims for a draft listing:

- “Pre-revenue study-planning and learning workspace.”
- “Working web app with a Neon/Gemini backend.”
- “Includes source code, SQL migrations, UI/motion assets, and local setup documentation, subject to an IP and credential inventory before transfer.”
- “A buyer will need their own hosting, database, storage, and Gemini credentials.”

Do not claim revenue, active users, verified student accounts, a published App Store/Google Play app, current production uptime, security certification, or transferable third-party accounts unless those facts are established with current evidence.

## Marketplace route

- **SideProjectors:** its current project rules allow pre-revenue and unfinished projects when the listing states what works and what remains. Its terms include a general parent/guardian permission clause for users who cannot form a binding contract, but they also explicitly tell children under 16 not to register. Because the acquisition plan identifies the seller as 15, do not register or list until a parent/guardian obtains written clarification from SideProjectors and confirms applicable law. The rules also say the account must be in the seller's name, so a guardian account is not an assumed workaround.
- **Sell Micro SaaS:** its current privacy policy says the site is not meant for anyone under 18. Do not create or operate a seller account as a minor.
- **StartExus:** its current terms require users to be at least 18 and able to enter a binding contract. Do not create or operate a seller account as a minor.

Marketplace rules can change. Recheck the linked terms immediately before listing. Do not use a false birth date or borrow another person's account. Ask the marketplace directly how a 15-year-old asset owner may participate, if at all, before choosing the listing path.

## Readiness gates before publishing

1. **Confirm ownership and rights.** Make an inventory of original code, generated and commissioned visuals, fonts, package licenses, domains, repositories, and any third-party material. Resolve any material that cannot be transferred or licensed for the buyer's intended use.
2. **Separate demo data.** Decide what production records are safe to show. Confirm ownership and consent for every human-submitted item. Do not transfer personal/student records. Replace shared test content with clearly synthetic demo data or remove it through a reviewed, backed-up cleanup plan.
3. **Set buyer access boundaries.** Keep source code and credentials out of the public listing. Provide a read-only demo or recording first; share source with a serious buyer through a controlled process. Rotate secrets and move the buyer to accounts they control at handover.
4. **Verify the running product.** Build the current commit, run the existing suite, check browser/mobile layouts, and smoke-test deployed health, upload/analysis, plan creation, chat, quiz, flashcards, and timer persistence. Record the commit and date. The planner change in this review still needs deployment and live verification.
5. **Prepare evidence.** Add the landing/demo URL, a concise walkthrough, current screenshots, feature notes, and a list of known limitations. Do not use the app's prior demo database as proof of users or traction.
6. **Document operations and costs.** Capture real provider plans and current bills for Neon, Gemini, hosting/domain, email, and any marketplace costs. Use dated evidence; do not estimate as if it were an actual bill.
7. **Define the transfer.** Decide whether the offer includes source, brand/assets, domain, deployed infrastructure, data, and handover time. The buyer must be able to recreate all services in their own accounts. Do not promise to transfer a provider account unless its terms allow it.
8. **Get adult review where required.** Since the marketplace plan identifies the seller as under 18, have a parent/guardian review platform eligibility, listing terms, payment handling, and any asset-sale agreement before publishing or negotiating.

## Local commands

```bash
npm ci
npm run build
npm test
npm run dev
```

For database migrations, configure `DATABASE_URL_UNPOOLED` locally and run `npm run db:migrate` only against the intended development database. Neon Functions receive `DATABASE_URL` and private storage configuration from Neon. Gemini credentials must remain server-side.

## Official marketplace references

- [SideProjectors Terms of Service](https://www.sideprojectors.com/legal/terms-of-service)
- [SideProjectors: What you can list](https://www.sideprojectors.com/help/what-you-can-list)
- [Sell Micro SaaS Privacy Policy](https://sellmicrosaas.com/privacy/)
- [StartExus Terms of Service](https://www.startexus.com/terms)
