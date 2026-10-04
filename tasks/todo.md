# Current task checklist

- [x] Correct the large Focus Sounds orb color for all sound choices.
- [x] Add restrained sound-specific motifs to the atmosphere list.
- [x] Keep a controllable live study timer running across route changes.
- [x] Fix Study Central header/chat width and fixed composer/feed scrolling.
- [x] Reveal the definition on the flipped flashcard and contain long text inside the paper frame.
- [x] Make Calendar real-date, month/year navigable, and date-selectable.
- [x] Remove stale calendar sample agenda and show an honest no-plan state until Gemini/API exists.
- [x] Add calendar month/year tests; `npm test` (9 passed), `npm run build`, and dev-server HTTP smoke test (200) pass.
- [ ] Visually inspect phone routes in a browser. Attempted, but the available browser-automation runtimes failed to start in this Windows session; no screenshot comparison could be completed.

## Explicitly deferred to Gemini/API integration

- [ ] Goal/deadline analysis of uploaded material and topic/concept extraction.
- [ ] API-generated backward study plans (Learn, Practice, Review, Focus).
- [ ] API-backed spaced repetition, mastery updates, and adaptive rescheduling after missed sessions.

Do not replace these deferred items with a local or simulated AI planner.

## Functionality phase — end-to-end acceptance

- [ ] Verify live Neon production schema and Function/bucket config without exposing credentials.
- [ ] Finish and live-test private Library upload, Gemini processing, grounded topic extraction, signed download, and deletion.
- [ ] Finish and live-test goal creation, optional material linking, backward study-plan generation, and Calendar schedule display.
- [ ] Verify adaptive Calendar completion/missed-session rebalancing and spaced-review de-duplication.
- [ ] Live-test productive chat, Socratic Coach, saved thread history, research sources, and return-to-study flow using actual materials/progress.
- [ ] Live-test quiz generation, private answer-key handling, hints, grading, persisted attempts, mastery/review updates.
- [ ] Live-test flashcard generation, persisted decks, all recall ratings, spaced-review updates, and Library access.
- [ ] Live-test focus-session start/pause/resume/reset/reload/completion and persisted focused time.
- [ ] Verify sound selection/volume persistence and playback continuity across every route.
- [ ] Verify Progress/Profile values are database-derived and change after real study/quiz/card actions.
- [ ] Run negative-path/security checks, full tests, build, and deployed end-to-end smoke checks.
- [x] Deploy the no-passcode API to the linked Neon production branch. `/health` and `/api/bootstrap` both return HTTP 200; do not paste secrets into chat.

## Current request: stale plans appearing as active chat tasks

- [x] Scope Home and default Focus task selection to the newest active goal.
- [x] Reclassify abandoned in-progress sessions as planned while preserving plan and chat history.
- [x] Serialize session starts and enforce at most one in-progress session per profile.
- [x] Preserve exact chat/session context; keep legacy sessionless threads out of session-scoped chat.
- [x] Apply missing additive Neon migrations and verify the live planner/chat/bootstrap flow.
- [x] Run regression tests, full tests, and production build.

Production verification (2026-09-29): Neon migrations 004–006 are applied; the API, planner, coach, and calendar Functions deployed successfully. Health/bootstrap/Calendar returned HTTP 200. Database aggregates show 0 stale or active in-progress sessions, 0 duplicate active-owner groups, and 0 linked chat/goal mismatches. Existing goals, sessions, and messages were preserved. A general sessionless chat insert was verified inside a rollback-only transaction.

## Current handoff

- Neon production Postgres has 18 public tables and now records migrations `001_study_system.sql` through `006_reconcile_study_session_context.sql`.
- The linked `production` branch is `aws-eu-central-1`; the `api`, `planner`, `coach`, and `calendar` Functions were redeployed for the current planning repair. The `uploads` bucket remains private.
- The shared-passcode gate is removed from the app and deployed API. The public demo data is shared, with no per-user isolation. Never print or request secret values in chat.
- Production currently has 10 active goals and 113 sessions (34 completed, 70 planned, 8 cancelled, 1 missed); none are marked in progress. Local verification for the latest request: 20 test files / 118 tests pass; `npm run build` passes.
- Recent logic coverage includes goal-scoped material context, reuse of matching mastery, Focus session planning with daily-budget enforcement, quiz-to-mastery/spaced-review propagation, and missed-session redistribution.
- The remaining handoff items above (Library ingestion, Gemini analysis, and broader negative-path/security checks) are separate from this planning/context repair. Never paste secret values into chat.

## Current request: make the plan, chat, and Calendar genuinely usable

- [ ] Replace generic/overlong plan copy with short topic-specific instructions; preserve the adaptive 2–8-step limit.
- [x] Route plan steps by kind: Learn/Focus to the active session chat, Practice to a topic-seeded quiz, Review to topic-seeded flashcards; Practice/Review start the generated activity on click.
- [x] Add additive chat-session/material schema; enforce thread/session identity and persist only thread-scoped attachments.
- [x] Add a `+` upload control in chat using the existing private upload and analysis flow; show attachment/progress/error states.
- [x] Make Calendar goal-scoped by default to the newest active goal, with a goal switcher and selected-day actions; do not remove existing rows. Add direct Start/Continue actions.
- [x] Add client fallback for the explicit `ROUTE_NOT_FOUND` feature-function mismatch; cover with regression tests.
- [x] Add focused regression tests, run app tests/build, apply only needed migrations, and deploy changed Neon Functions. Live planner, coach, and calendar health checks returned HTTP 200; the filtered September calendar returned 3 sessions for the latest active plan and no cancelled rows.

Read-only baseline: Calendar Function health and endpoint return 200; September has 58 session rows (26 planned, 3 in progress, 22 completed, 1 missed, 6 cancelled), peaking at 16 on one date. Bootstrap has 10 active goals and 113 sessions. These are existing shared-demo records and will not be deleted.
