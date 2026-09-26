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
- Public hackathon access uses one shared passcode gate. Do not add per-user authentication or a local/model fallback.
- Shared demo data is intentionally global to the passcode. Treat this as demo-only; it is not tenant isolation.
- A function is not considered connected until the deployed Function URL passes authenticated smoke tests against the production branch.

### Ordered vertical slices and acceptance criteria

1. **Database and deployment boundary** — verify the production schema, Neon Function config, private bucket env, passcode handling, Gemini secret injection, CORS, and generic error handling. Keep real secrets out of source and logs.
2. **Library ingestion** — upload permitted files to private storage, validate size/type, extract/process them with Gemini in the Function, persist summaries/topics, and use only processed materials as later AI context. Downloads/deletes must use expiring signed URLs and remove corresponding rows/objects.
3. **Goal-to-plan** — create a goal with subject, deadline, daily availability, and optional library materials; use Gemini to identify grounded topics; create a backward schedule with Learn/Practice/Review/Focus sessions; show that schedule in Calendar.
4. **Adaptive Calendar** — completion updates activity/progress; marking a session missed rebalances remaining planned work before the deadline; spaced reviews respect topic mastery and do not create duplicate same-day reviews.
5. **Study Central** — productive chat, Socratic guidance, and research breaks use selected material, active goal/session, thread history, and mastery context; save every turn/break; returning from research restores study context. No browser-local or canned AI response.
6. **Quiz loop** — generate from selected topic/material, reveal hints without leaking answer keys, grade submitted answers server-side, save attempts/explanations, and feed outcomes into topic mastery/review timing.
7. **Flashcard loop** — generate and persist decks/cards from topic/material; fit UI content; record Again/Hard/Good/Easy ratings; update mastery and next-review timing; make saved decks available in Library.
8. **Focus and sound** — focus sessions persist across route changes/reloads, bind to planned work when available, and record completed focused time; sound choice/volume persist while playback remains app-global across routes.
9. **Progress/profile** — derive activity, focus time, quiz performance, and mastery from persisted events/results; empty states must not fabricate sample data.
10. **Cross-feature audit** — verify each action propagates across Library, chat, quizzes/cards, Calendar, mastery, and Progress; handle stale IDs, missing/unprocessed materials, retries, duplicate submissions, and API errors safely.
11. **Live release verification** — run tests/build, deploy only after required secrets are present, then verify health, access gate, bootstrap, upload/process, goal/plan, chat, quiz, card review, calendar completion/miss, focus persistence, and Progress against the deployed Function. Report any feature that cannot be genuinely exercised.

### Current deployment gate

`DATABASE_URL` and Neon storage environment variables are present locally. `DEMO_ACCESS_PASSCODE` and `GEMINI_API_KEY` are not yet present in `.env.local`; the real API must not be deployed until those are supplied. The sample Function is not evidence of app connectivity. Ask the user to add the two values locally (never in chat), then deploy and run the live checks above.
