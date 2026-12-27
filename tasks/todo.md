# Current release checklist

## Completed

- [x] Add Neon Managed Auth to the client and derive API identity from verified JWT subjects.
- [x] Scope protected database operations to the authenticated owner and add migration 011 for ownership constraints.
- [x] Preserve legacy ownerless data while making it inaccessible to signed-in accounts by default.
- [x] Pin direct dependency versions and record supported Node/npm versions.
- [x] Add GitHub Actions for clean install, existing tests, production build, and production dependency audit.
- [x] Add account email verification and one-time-code password recovery; require verified email and revoke sessions after password resets in `neon.ts`.
- [x] Add owner-scoped account data deletion with password reauthentication, explicit confirmation, and durable private-object cleanup retries.
- [x] Scope browser profile identity and the flashcard handoff ID to the verified Neon account ID.
- [x] Record the completed production cleanup: 126 study sessions and 8 linked chats were removed on 2026-12-26; six sessionless chats and other ownerless data were preserved.
- [x] Confirm study sessions are created only through the user-started setup flow or explicit manual Calendar entry; screen loads do not create them.
- [x] Keep `main` synchronized with `origin/main`; Actions run 16 passed on `cae4b93` (31 test files, 187 tests, build, and production dependency audit).

## Still required before public listing

- [ ] Reauthenticate the Neon CLI (`neon auth --profile DEFAULT`).
- [ ] Provide the exact deployed app origin and configure Auth trusted domains and Function CORS.
- [ ] Confirm Neon Managed Auth eligibility and user-deletion support; set verification method to OTP, configure production email delivery, disable localhost access, apply migrations 011 and 012, deploy all Functions, and verify production configuration.
- [ ] Smoke-test account deletion with a disposable production account and private upload, including retry after object-storage failure.
- [ ] Run two-account isolation checks plus deployed sign-in, session restoration, and feature smoke tests.
- [ ] Finish phone/desktop visual QA and capture dated evidence.
- [ ] Complete privacy, terms, and support pages; confirm provider-enabled account deletion with a production smoke test.
- [ ] Inventory IP, assets, provider costs, buyer handoff, demo recording, and known limitations.
- [ ] Obtain parent/guardian and marketplace eligibility guidance before listing; the acquisition plan says the seller is 15.

## Known limits

- This is a web app, not a published iOS/Android product.
- The production auth rollout is not complete; do not advertise secure production accounts yet.
- The production bundle builds successfully but has a 572.72 kB JavaScript chunk before gzip.
- Local Windows dependencies need a clean reinstall after the locked Vite process exits. The clean GitHub CI install, tests, build, and audit passed on `cae4b93`.
