# StudyNous release plan

## Objective

Prepare the existing web app and a truthful, transferable buyer package for the buyer-listing marketplaces selected by the owner. The acquisition plan targets at least $1,000 in proceeds in about 60 days; this is a goal, not a valuation or a promise. The landing page is being produced separately.

## Verified state — 2026-12-27

- The verified account-auth source and the completed session cleanup record are on `origin/main`; no repeat deletion command is included.
- The source auth flow supports email/password sign-in, required email verification, and one-time-code password recovery. Password resets revoke existing sessions. These settings are declared in `neon.ts`; the production branch has not received them yet.
- API requests derive identity from verified Neon JWTs, and protected data operations are owner-scoped. Production rollout is still gated on Neon reauthentication, the exact app origin, migration 011, and Function redeployment.
- Browser profile identity and the selected flashcard handoff ID are now namespaced by the verified Neon account ID, so one signed-in account cannot reuse another account's local identity or stale selection.
- GitHub Actions run 16 passed on `cae4b93`: clean dependency installation, all 187 tests across 31 files, the production build (including `neon.ts` typecheck), and production dependency audit with 0 vulnerabilities.
- The production build passes; Vite reports a 572.72 kB JavaScript chunk (178.40 kB gzipped) over its 500 kB warning threshold.
- The app is a web product. It has no App Store/Google Play package or installed PWA manifest. Do not list it as a published mobile app.
- Existing rows without verified account ownership remain inaccessible to signed-in accounts. The documented one-time production cleanup on 2026-12-26 removed 126 study sessions and 8 linked chats; six sessionless chats and other ownerless rows were preserved.
- The normal app flow creates sessions only after the user chooses **Start new study session** and submits the setup flow. Loading or switching screens does not create sessions. The data-generation paths are the goal-creation endpoint and explicit manual Calendar entry.
- A current public app origin and public demo URL are not recorded in the repository.

## Release gates

1. **Finish production identity setup.** Reauthenticate the Neon CLI, confirm the target project is eligible for Managed Auth, apply the configured Auth policy, and set the exact production app origin. Add that origin to Neon Auth trusted domains and `STUDYNOUS_ALLOWED_ORIGINS`.
2. **Apply and deploy safely.** Apply `db/migrations/011_account_ownership.sql` and `db/migrations/012_account_deletion_cleanup.sql` to the intended production branch, deploy all Functions from the current commit, and verify the deployed Auth URL/JWKS environment. Preserve other legacy ownerless rows until their mapping is individually reviewed.
3. **Verify account boundaries in production.** Test sign-up, sign-in, sign-out, reload/session restoration, account A/B isolation, session/chat context isolation, and inaccessible ownerless rows. Smoke-test upload, planning, coach, quizzes, flashcards, calendar, and focus persistence.
4. **Complete product QA.** Inspect the current app at phone and desktop sizes, check keyboard/accessibility basics, and record issues with screenshots and commit IDs. The browser automation runtime was unavailable in the last local pass, so visual QA is still open.
5. **Prepare the buyer package.** Confirm code, brand, generated artwork, font, and third-party license rights; inventory provider costs from dated account evidence; prepare screenshots, a demo recording, known limitations, and a clean setup/handover guide. Do not publish secrets or student data.
6. **Check marketplace eligibility.** Recheck the selected marketplaces' current rules. The acquisition plan identifies the seller as 15, so get a parent/guardian's review and written marketplace guidance before account creation, listing, negotiation, or payment handling.
7. **Close transfer details.** Specify exactly what the buyer receives, keep service credentials out of the offer, and document how a buyer recreates hosting, database, storage, model access, and domains under accounts they control.

## Current blockers

- The saved Neon CLI session is expired. A fresh sign-in is awaiting confirmation because the CLI requests account-wide create, modify, and delete access for Neon projects and organizations. Production configuration and migration/deployment actions remain paused pending that choice.
- The exact public app origin is unknown. Auth trusted domains and Function CORS cannot be configured safely without it.
- The production branch also needs email verification method set to `otp`, a verified sender/provider for dependable delivery, and localhost access disabled. The UI's verification and recovery flows are not usable in production until these branch settings are applied.
- The Neon Auth branch's self-service user-deletion setting is not enabled or verified. The app deletes owned study data first, then asks Neon Auth to delete the identity; if the provider refuses, the UI explains that the study data is already gone and the account remains open. Smoke-test this path on a disposable account before release.
- Visual QA, deployed feature checks, product privacy/legal pages, provider-enabled account deletion, and marketplace eligibility are not yet evidenced.
- The local Windows `node_modules` tree was interrupted by a file lock during a clean reinstall. GitHub's clean-runner install and complete CI run passed; local package commands need a clean reinstall after the process holding the native Vite binary releases it.

## Guardrails

- Never claim revenue, users, uptime, security certification, or mobile-store publication without current evidence.
- Never copy credentials into source, public listings, or chat.
- Do not delete production records as routine release prep. Preserve the remaining ownerless data until its mapping is individually reviewed.
- Keep `docs/acquisition-readiness.md` as the buyer-facing facts and marketplace reference; this file tracks engineering gates.
