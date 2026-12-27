# StudyNous acquisition readiness

**Reviewed:** 2026-12-27
**Scope:** buyer-marketplace preparation for the existing StudyNous web app. The landing page is being produced separately.

**Owner's target from the provided acquisition plan:** at least $1,000 sale proceeds in roughly 60 days. This is a goal, not a valuation or a public asking price.

## Current product facts

- StudyNous is a React, TypeScript, and Vite web app with a Hono API deployed as Neon Functions, Neon Postgres, private object storage, and server-side Gemini calls.
- The product contains material upload and analysis, goal-based study planning, session-scoped chat, quizzes, flashcards, focus timing, calendar, and progress/profile surfaces.
- The current source includes email/password sign-in, email verification by one-time code, and password recovery by one-time code. `neon.ts` requires verified email and revokes existing sessions after a password reset. Each Neon Function verifies the bearer JWT and derives the owner ID from its signed subject; client supplied profile IDs are ignored. Protected API routes and SQL reads/writes are owner scoped, and new owner-required records reject null owners.
- Browser profile identity, flashcard handoff ID, and focus-break state are namespaced by the verified Neon account ID, preventing local account switching from reusing another account's private state.
- The account and ownership changes are pushed to GitHub but are not applied to production. Neon Managed Auth is not enabled in the production project, migrations `011_account_ownership.sql` and `012_account_deletion_cleanup.sql` have not been applied there, and production Functions have not been redeployed. Production therefore remains on its prior access behavior until those steps are completed.
- Existing records without an explicit verified-account mapping are preserved but inaccessible to signed-in accounts pending an individually reviewed migration. The earlier read-only production check found shared ownerless data. A guarded cleanup removed 126 old sessions and 8 linked chat threads; no content from the six remaining sessionless chats was read or removed.
- The source now includes account deletion with password reauthentication, a typed confirmation, owner-scoped database cleanup, and durable retries for private object deletion. The Neon SDK exposes `deleteUser`, but Better Auth disables user deletion by default; confirm the production Neon Auth branch permits that endpoint before claiming account deletion is complete. Neon’s documented `neon.ts` settings do not currently list the Better Auth `user.deleteUser` option, so a supported provider-side configuration path must be confirmed. The repository has no Android or iOS wrapper, store package, or PWA installation manifest. List it as a web product/demo, not a published mobile app.
- No repository-level `LICENSE` file was found. The current dependency inventory is in [`docs/third-party-licenses.md`](third-party-licenses.md); confirm ownership, asset rights, and third-party license terms before offering an exclusive source/IP transfer.
- The landing page, public demo URL, final recording, screenshots, current operating-cost figures, and production deployment verification are not part of this repository review.
- The latest local planner change now persists multiple topic-linked Learn/Practice/Review/Focus steps using the existing adaptive planner. It has a focused workflow test, but this local change has not been deployed or checked against the live database in this pass.

## Verification (2026-12-27)

- GitHub Actions run 18 passed on commit `5b8aa36`: clean install, all 31 test files and 187 tests, production build including TypeScript checks for `neon.ts`, and a full `npm audit --audit-level=low` (0 vulnerabilities).
- Direct dependencies are exact-pinned. `@neon/config` is pinned to `1.19.0` so the committed Managed Auth settings use the current config interface.
- Vite reports the generated JavaScript chunk is 572.72 kB before gzip (178.40 kB gzipped), above its 500 kB warning threshold. The build passes, but initial-load bundle size remains a performance follow-up.
- The documented one-time cleanup on 2026-12-26 removed 126 old production study sessions and 8 linked chats. It preserved the six sessionless chats and other ownerless rows; no remaining ownerless content was read or removed.
- No production migration or application deployment was performed. Live auth, account isolation, deletion, and product flows still need verification after enabling Auth, configuring the deployed app origin, applying migrations 011 and 012, and deploying all Functions. Configure Neon Auth trusted domains, OTP verification, production email delivery, and localhost access before public sign-up. Verify the deletion route with a dedicated disposable account and a private upload; test both successful S3 removal and a retained cleanup job after an object-store failure.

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
4. **Enable and verify secure accounts.** Enable Neon Managed Auth on the intended project, set the app's Auth URL, configure trusted domains and production email delivery, set the exact Function CORS origin, apply migrations 011 and 012, deploy every Function, and test sign-up/sign-in, account separation, and ownerless-record inaccessibility. Confirm `authClient.deleteUser` is enabled on that Neon Auth branch before shipping self-service account deletion.
5. **Verify the running product.** Build the current commit, run the existing suite, check browser/mobile layouts, and smoke-test deployed health, upload/analysis, plan creation, chat, quiz, flashcards, and timer persistence. Record the commit and date.
6. **Prepare evidence.** Add the landing/demo URL, a concise walkthrough, current screenshots, feature notes, and a list of known limitations. Do not use the app's prior demo database as proof of users or traction.
7. **Document operations and costs.** Capture real provider plans and current bills for Neon, Gemini, hosting/domain, email, and any marketplace costs. Use dated evidence; do not estimate as if it were an actual bill.
8. **Define the transfer.** Decide whether the offer includes source, brand/assets, domain, deployed infrastructure, data, and handover time. The buyer must be able to recreate all services in their own accounts. Do not promise to transfer a provider account unless its terms allow it.
9. **Get adult review where required.** Since the marketplace plan identifies the seller as under 18, have a parent/guardian review platform eligibility, listing terms, payment handling, and any asset-sale agreement before publishing or negotiating.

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
