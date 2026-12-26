# Current release checklist

## Completed

- [x] Add Neon Managed Auth to the client and derive API identity from verified JWT subjects.
- [x] Scope protected database operations to the authenticated owner and add migration 011 for ownership constraints.
- [x] Preserve legacy ownerless data while making it inaccessible to signed-in accounts by default.
- [x] Pin direct dependency versions and record supported Node/npm versions.
- [x] Add GitHub Actions for clean install, existing tests, production build, and production dependency audit.
- [x] Add account email verification and one-time-code password recovery; require verified email and revoke sessions after password resets in `neon.ts`.
- [x] Prepare a target-checked, transactional cleanup command for existing study sessions and linked chats; it refuses to cascade-delete plan steps without the exact reviewed count.
- [x] Confirm study sessions are created only through the user-started setup flow or explicit manual Calendar entry; screen loads do not create them.
- [x] Push the current release and auth commits to `origin/main`; Actions passed all steps on `f27e17c`.

## Still required before public listing

- [ ] Reauthenticate the Neon CLI (`neon auth --profile DEFAULT`).
- [ ] Preflight the target and row counts, then run the approved cleanup. Get the user's approval before any plan-step cascade.
- [ ] Provide the exact deployed app origin and configure Auth trusted domains and Function CORS.
- [ ] Confirm Neon Managed Auth eligibility, set verification method to OTP, configure production email delivery, disable localhost access, apply migration 011, deploy all Functions, and verify production configuration.
- [ ] Run two-account isolation checks plus deployed sign-in, session restoration, and feature smoke tests.
- [ ] Finish phone/desktop visual QA and capture dated evidence.
- [ ] Complete privacy, terms, support, and account deletion behavior for the intended public release.
- [ ] Inventory IP, assets, provider costs, buyer handoff, demo recording, and known limitations.
- [ ] Obtain parent/guardian and marketplace eligibility guidance before listing; the acquisition plan says the seller is 15.

## Known limits

- This is a web app, not a published iOS/Android product.
- The production auth rollout is not complete; do not advertise secure production accounts yet.
- The production bundle builds successfully but has a 572.63 kB JavaScript chunk before gzip.
- Local Windows dependencies need a clean reinstall after the locked Vite process exits. The clean GitHub CI install, tests, build, and audit passed for `8717b5f`.
