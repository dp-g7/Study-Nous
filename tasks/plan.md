# StudyNous UI and calendar corrections

## Ordered implementation

1. **Focus Sounds color correctness** — derive the large player orb and its accents from the selected sound tone; make Deep brown visibly brown and preserve the other sound identities.
2. **Focus Sounds list character** — add small, restrained sound-specific visual motifs to the existing five rows without adding unrelated collage assets or changing the overall layout.
3. **Study Central timer** — move timer state to the app shell so it survives route changes; provide clear start/pause/reset controls and a live progress ring/countdown.
4. **Study Central responsive layout** — constrain header and message content to the viewport, preserve the logo and profile mark, and keep the message feed independently scrollable with a fixed composer.
5. **Flashcard containment** — make both card faces shrink/wrap safely for long prompts and answers, with any overflow scrolling only inside the paper frame.
6. **Calendar correctness** — use the current real date, support previous/next month (including year and leap-year transitions), Today, and selecting a date; remove the hard-coded September 2026 agenda.
7. **Calendar/API boundary** — do not generate a local substitute for Gemini or claim to analyze materials. Keep future goal/deadline analysis, topic plans, spaced repetition, mastery updates, and missed-session rebalancing explicitly dependent on the future API integration; show an honest empty/API-pending state meanwhile.
8. **Verification** — add/extend calendar utility tests, run the full test suite and production build, smoke-test the dev server, and inspect affected phone layouts where the browser runtime permits.

## Acceptance criteria

- The large sound orb, selected-state treatment, and volume accent match the selected sound; Deep brown is brown.
- The sound list has subtle, distinct visual identity without changing its established composition.
- The timer remains live across app routes and can be started, paused, and reset accessibly.
- At narrow phone widths, Study Central has no horizontal clipping; header identity is intact; only chat messages scroll while the composer stays in place.
- Long flashcard content never paints outside either paper face; constrained copy remains reachable inside the frame.
- Calendar dates match the local Gregorian calendar for every navigable month/year; selection and Today work; no stale hard-coded agenda remains.
- No local AI, simulated Gemini output, or fabricated adaptive plan is introduced. Future AI planning requirements remain: goal/deadline and optional materials; topic extraction; backward scheduling with Learn/Practice/Review/Focus; spaced repetition; mastery-driven intervals; missed-session rebalancing.
- `npm test` and `npm run build` pass; the dev server returns the app successfully. Browser inspection is reported accurately if the available automation runtime cannot launch.

## Scope notes

This was the prior UI-phase boundary: AI material analysis and personalized planning were deliberately deferred rather than simulated. The functionality phase below now makes the real Neon/Gemini implementation active. Existing user work in the repository is preserved; no commit or destructive cleanup is in scope.

## Functionality phase: connected StudyNous learning loop

### Architecture and constraints

- Neon Postgres is the source of truth; the private Neon `uploads` bucket stores source files.
- The browser calls the Neon `api` Function. Gemini calls, prompts, and model output validation remain inside that Function only.
- No shared-passcode or per-user authentication is used for the public hackathon demo. All API routes are publicly callable; shared database data is global and not tenant-isolated.
- Keep API input validation, private object storage, security headers, and AI request throttling. Never expose secrets in the browser.
- A function is not considered connected until the deployed Function URL passes unauthenticated smoke tests against the production branch.

### Ordered vertical slices and acceptance criteria

1. **Database and deployment boundary** — verify the production schema, Neon Function config, private bucket env, public API behavior, Gemini secret injection, CORS, and generic error handling. Keep real secrets out of source and logs.
2. **Library ingestion** — upload permitted files to private storage, validate size/type, extract/process them with Gemini in the Function, persist summaries/topics, and use only processed materials as later AI context. Downloads/deletes must use expiring signed URLs and remove corresponding rows/objects.
3. **Goal-to-plan** — create a goal with subject, deadline, daily availability, and optional library materials; use Gemini to identify grounded topics; create a backward schedule with Learn/Practice/Review/Focus sessions; show that schedule in Calendar.
4. **Adaptive Calendar** — completion updates activity/progress; marking a session missed rebalances remaining planned work before the deadline; spaced reviews respect topic mastery and do not create duplicate same-day reviews.
5. **Study Central** — productive chat, Socratic guidance, and research breaks use selected material, active goal/session, thread history, and mastery context; save every turn/break; returning from research restores study context. No browser-local or canned AI response.
6. **Quiz loop** — generate from selected topic/material, reveal hints without leaking answer keys, grade submitted answers server-side, save attempts/explanations, and feed outcomes into topic mastery/review timing.
7. **Flashcard loop** — generate and persist decks/cards from topic/material; fit UI content; record Again/Hard/Good/Easy ratings; update mastery and next-review timing; make saved decks available in Library.
8. **Focus and sound** — focus sessions persist across route changes/reloads, bind to planned work when available, and record completed focused time; sound choice/volume persist while playback remains app-global across routes.
9. **Progress/profile** — derive activity, focus time, quiz performance, and mastery from persisted events/results; empty states must not fabricate sample data.
10. **Cross-feature audit** — verify each action propagates across Library, chat, quizzes/cards, Calendar, mastery, and Progress; handle stale IDs, missing/unprocessed materials, retries, duplicate submissions, and API errors safely.
11. **Live release verification** — run tests/build, deploy only after required secrets are present, then verify health, public bootstrap, upload/process, goal/plan, chat, quiz, card review, calendar completion/miss, focus persistence, and Progress against the deployed Function. Report any feature that cannot be genuinely exercised.

### Current deployment gate

No demo-passcode secret is required. Keep `DATABASE_URL`, Neon storage settings, and `GEMINI_API_KEY` in secure environment configuration only. The current Function is deployed on the linked production branch: `/health` and public `/api/bootstrap` return HTTP 200, and the local phone preview opens Home. Continue with live checks for material analysis, planning, practice, and cross-feature updates.

## Current request: make plans executable, chats session-scoped, and Calendar focused

### Evidence from the live app (read-only)

- The deployed Calendar Function health check and `/api/calendar` both return HTTP 200. The client-facing route error is a Function-URL/routing mismatch, not a missing Neon endpoint.
- September currently contains 58 stored session rows across five calendar dates (26 planned, 3 in progress, 22 completed, 1 missed, 6 cancelled); the busiest date has 16 rows.
- Bootstrap currently has 10 active goals and 113 sessions. The existing Calendar renders all goals together, so old/test plans accumulate into a noisy agenda. Do not delete these records; default to one active goal and let the student switch goals.

### Ordered implementation

1. **Make plan content concrete and plain-language.** Preserve the existing adaptive 2–8 step limit, stop replacing step instructions with long AI topic summaries, and make every step name its topic plus one small action. Keep the selected topic/session IDs intact.
2. **Make each plan step launch its actual activity.** Starting a step records it as in-progress, then routes Learn/Focus to the session chat, Practice to a quiz on that step’s topic, and Review to flashcards on that topic. Keep generation user-triggered and preserve current session context.
3. **Isolate chat by study session.** Add a nullable session foreign key to threads and a thread/material junction table. A thread’s server-owned session/goal/topic/material scope is canonical; reject attempts to reuse a thread from another session and never fall back to unrelated global topics/materials.
4. **Add chat file attachments.** Reuse the existing private upload-and-analysis flow from Library, expose an accessible `+` picker in the chat composer, show upload progress/errors/attached file names, and attach only successfully analyzed files to the current thread. Keep Gemini calls and source-text handling on the Neon Function.
5. **Repair and focus Calendar.** Retry the general API only when a feature Function specifically reports `ROUTE_NOT_AVAILABLE`; add an optional goal filter to the calendar endpoint; default the screen to the newest active goal and allow switching among active goals. Keep month dots as an overview, and show only that goal’s sessions on the selected date with clear status/actions. Do not silently create sessions or delete old plans.
6. **Verify the cross-feature flow.** Add regression tests for planner wording/action-kind mapping, session-thread isolation/attachment persistence, Calendar goal filtering and Function fallback. Apply additive migrations only, run focused/full tests and production build, deploy only changed Functions, and smoke-check the live routes without exposing study content or secrets.

### Acceptance criteria

- A student can understand each step at a glance, and each CTA lands on the corresponding topic-specific chat, quiz, or flashcard workflow.
- A chat started for one study session cannot load or mutate another session’s history/context; general chat still accepts normal conversation.
- The composer can upload supported files through the existing private Library pipeline and use those files only in the current thread.
- Calendar can show one active plan at a time, switch goals, and act on the selected day; a stale/wrong feature URL no longer strands it on “route unavailable” when the general API route is available.
- Existing persisted study data remains untouched; no local AI substitute is introduced.

## Current request: reconcile stale planning state with chat context

### Root-cause evidence (read-only production inspection)

- The screenshot's 125-minute task was persisted as `in_progress` for about 53 hours and is linked to one chat thread. The thread/session relation itself is valid; the task status was stale, so the chat correctly displayed a stale session as active.
- Before repair, there were 3 `in_progress` sessions, all older than 52 hours, across 10 active goals and 113 sessions. No duplicate generated-plan groups or thread-to-goal mismatches were found.
- `HomeScreen` and the global focus-task selector choose from every goal's sessions, so an older plan can become the app-wide "next" task. Starting a second plan step does not release an earlier `in_progress` step.
- Six legacy chat threads have no study-session link. Preserve them as legacy data; they cannot supply session context and must remain excluded from session chats.
- Before deployment, Neon had only migrations 001-003 applied; the API also required the existing additive migrations 004-005 plus the new consistency migration 006.

### Ordered repair

1. Scope Home and default Focus task selection to the newest active goal; keep an explicitly selected chat tied only to its selected persisted session.
2. Recover abandoned in-progress steps to `planned` without deleting their plan/chat history, and make session start a transaction that releases any prior active step for that profile. Add a database uniqueness guard for one active session per profile.
3. Add regression tests for stale/global task selection, the active-session transition, and preserved exact chat/session binding. Do not migrate sessionless legacy chats to arbitrary tasks.
4. Apply additive migrations in order, deploy the affected Functions, and verify bootstrap, planner start, chat-session isolation, and Calendar output against the linked branch.

### Acceptance criteria

- No Home or default Focus task is selected from an unrelated older goal.
- Only one session per profile can remain in progress; a session idle for more than 12 hours is returned to planned rather than being shown as active.
- Session-linked chat continues to use only its own persisted session/goal/topic/material context; legacy sessionless chats never inherit a task.
- Existing plans, completed work, and messages are preserved; no valid rows are deleted or fabricated.
- Required migrations are applied and relevant deployed endpoints use the matching schema; focused/full tests and build pass.

### Verification result

- Migrations 004-006 applied; the API, planner, coach, and calendar Neon Functions all redeployed successfully.
- Live `/health`, `/api/bootstrap`, and `/api/calendar` smoke checks returned HTTP 200. Production now has zero stale `in_progress` sessions, zero duplicate active-owner groups, and zero linked chat/goal mismatches. The screenshot's task was recovered to `planned`; its session and chat history were preserved.
- Added a transactional single-active-session transition, database uniqueness protection, activity timestamp refresh for session chats, and database validation that a linked chat's goal matches its exact session. General sessionless chats remain allowed and legacy unlinked chats are not reassigned.
- Home and default Focus selection now use only the latest active goal; Focus and Study Central resolve an explicitly selected session by ID. Starting a task also updates the client view consistently while bootstrap refreshes.
- Verification: 20 test files / 118 tests pass, and the production build succeeds. The browser automation surface was unavailable, so this was verified through unit tests, the local preview HTTP response, live Function routes, and aggregate-only database checks.
