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
- [ ] Deploy the real API only after `DEMO_ACCESS_PASSCODE` and `GEMINI_API_KEY` are set in ignored `.env.local`; do not paste either secret into chat.

## Current handoff

- Neon production Postgres connectivity was reverified with read-only queries: database `neondb` has 18 public tables, and `schema_migrations` records `001_study_system.sql`.
- The linked `production` branch is `aws-eu-central-1`; `neon config status` confirms the `api` Function and private `uploads` bucket. The deployed `/health` endpoint still returns the starter `Hello from Neon Functions` response.
- `.env.local` has `DATABASE_URL` and the object-storage endpoint, but `DEMO_ACCESS_PASSCODE` and `GEMINI_API_KEY` are still missing. Deployment must wait for both; never print or request either secret in chat.
- API implementation and local verification are ready for deployment: 13 test files / 43 tests pass; `npm run build` passes.
- Recent logic coverage includes goal-scoped material context, reuse of matching mastery, Focus session planning with daily-budget enforcement, quiz-to-mastery/spaced-review propagation, and missed-session redistribution.
- The currently deployed Function is still the starter endpoint. Next: add the two secrets locally, then run `neon deploy --env .env.local` and perform authenticated live smoke tests. Never paste secret values into chat.
