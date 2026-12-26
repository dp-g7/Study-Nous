# StudyNous release plan

## Objective

Prepare the existing web app and a truthful, transferable buyer package for the buyer-listing marketplaces selected by the owner. The acquisition plan targets at least $1,000 in proceeds in about 60 days; this is a goal, not a valuation or a promise. The landing page is being produced separately.

## Verified state — 2026-12-27

- The latest application-code commit, `f27e17c`, is pushed to `origin/main`.
- The source auth flow supports email/password sign-in, required email verification, and one-time-code password recovery. Password resets revoke existing sessions. These settings are declared in `neon.ts`; the production branch has not received them yet.
- API requests derive identity from verified Neon JWTs, and protected data operations are owner-scoped. Production rollout is still gated on Neon reauthentication, the exact app origin, migration 011, and Function redeployment.
- GitHub Actions passed clean dependency installation, all 179 existing tests, the production build (including the new `neon.ts` typecheck and cleanup-script syntax check), and production dependency audit on `f27e17c`.
- The existing suite contains 30 test files and 179 tests. The production build passes; Vite reports a 572.63 kB JavaScript chunk (178.33 kB gzipped) over its 500 kB warning threshold.
- The app is a web product. It has no App Store/Google Play package or installed PWA manifest. Do not list it as a published mobile app.
- Existing rows without verified account ownership remain inaccessible to signed-in accounts. The owner's separately approved one-time cleanup of the existing study sessions and their linked chat threads remains pending; no production data has been changed for that request.
- The normal app flow creates sessions only after the user chooses **Start new study session** and submits the setup flow. Loading or switching screens does not create sessions. The data-generation paths are the goal-creation endpoint and explicit manual Calendar entry.
- A guarded `db:clear-existing-sessions` command is prepared for the approved one-time cleanup. It prints the database target and dependent row counts, preserves unrelated records, and stops before deleting any plan steps until their exact cascade count is approved.
- A current public app origin and public demo URL are not recorded in the repository.

## Release gates

1. **Finish production identity setup.** Reauthenticate the Neon CLI, confirm the target project is eligible for Managed Auth, apply the configured Auth policy, and set the exact production app origin. Add that origin to Neon Auth trusted domains and `STUDYNOUS_ALLOWED_ORIGINS`.
2. **Clear the previously requested test sessions.** Run the guarded cleanup against the verified production target. It deletes existing study sessions and chats attached to them; preserve goals, materials, and unlinked chats. Review the preflighted plan-step cascade before proceeding.
3. **Apply and deploy safely.** Apply `db/migrations/011_account_ownership.sql` to the intended production branch, deploy all Functions from the current commit, and verify the deployed Auth URL/JWKS environment. Preserve other legacy ownerless rows until their mapping is individually reviewed.
4. **Verify account boundaries in production.** Test sign-up, sign-in, sign-out, reload/session restoration, account A/B isolation, session/chat context isolation, and inaccessible ownerless rows. Smoke-test upload, planning, coach, quizzes, flashcards, calendar, and focus persistence.
5. **Complete product QA.** Inspect the current app at phone and desktop sizes, check keyboard/accessibility basics, and record issues with screenshots and commit IDs. The browser automation runtime was unavailable in the last local pass, so visual QA is still open.
6. **Prepare the buyer package.** Confirm code, brand, generated artwork, font, and third-party license rights; inventory provider costs from dated account evidence; prepare screenshots, a demo recording, known limitations, and a clean setup/handover guide. Do not publish secrets or student data.
7. **Check marketplace eligibility.** Recheck the selected marketplaces' current rules. The acquisition plan identifies the seller as 15, so get a parent/guardian's review and written marketplace guidance before account creation, listing, negotiation, or payment handling.
8. **Close transfer details.** Specify exactly what the buyer receives, keep service credentials out of the offer, and document how a buyer recreates hosting, database, storage, model access, and domains under accounts they control.

## Current blockers

- The saved Neon CLI session is expired (`invalid_grant`). Production configuration and migration/deployment actions cannot continue until the owner signs in again with `neon auth`.
- The exact public app origin is unknown. Auth trusted domains and Function CORS cannot be configured safely without it.
- The production branch also needs email verification method set to `otp`, a verified sender/provider for dependable delivery, and localhost access disabled. The UI's verification and recovery flows are not usable in production until these branch settings are applied.
- The approved session cleanup has not run because the production Neon CLI session is expired. Before deletion, preflight the affected session, linked chat, and cascading plan-step counts. Preserve goals, materials, and chats not attached to those sessions.
- Visual QA, deployed feature checks, product privacy/legal pages, account deletion, and marketplace eligibility are not yet evidenced.
- The local Windows `node_modules` tree was interrupted by a file lock during a clean reinstall. GitHub's clean-runner install and complete CI run passed; local package commands need a clean reinstall after the process holding the native Vite binary releases it.
- The cleanup command's local preflight did not reach the database because the interrupted local dependency tree is missing `pg`. No database connection or data change occurred; the clean CI runner successfully installed dependencies and syntax-checked the command.

## Guardrails

- Never claim revenue, users, uptime, security certification, or mobile-store publication without current evidence.
- Never copy credentials into source, public listings, or chat.
- Do not delete production records as routine release prep. The one-time session/chat cleanup is specifically approved; preflight its cascade effects and keep it limited to existing study sessions and their linked chat threads. Preserve other user data.
- Keep `docs/acquisition-readiness.md` as the buyer-facing facts and marketplace reference; this file tracks engineering gates.
