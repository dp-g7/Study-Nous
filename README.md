# StudyNous

StudyNous is a responsive study workspace with AI-guided learning, material analysis, adaptive study planning, quizzes, flashcards, a focus timer, and a calendar.

## Product status

The repository contains the web application and a Neon/Gemini backend implementation. It is currently a pre-revenue web product, not a finished native App Store or Google Play release. The source includes Neon Managed Auth email/password sign-in, verified account ownership, and a self-service data/account deletion flow. Those changes still need to be enabled, migrated, and deployed in the production project; Neon Auth must also permit the user deletion endpoint. Review the current release gates in [`docs/acquisition-readiness.md`](docs/acquisition-readiness.md) before describing the app as production-ready.

The StudyNous landing page is being prepared separately from this application repository.

## Architecture

- **Web client:** React, TypeScript, Vite, Framer Motion, and GSAP.
- **API:** Hono endpoints deployed as Neon Functions, split by materials, planner, coach, quizzes, flashcards, and calendar.
- **Database:** Neon Postgres. Schema changes live in `db/migrations/` and are applied in filename order.
- **Accounts:** Neon Managed Auth. The browser sends a short-lived bearer token; Neon Functions verify it and map the signed user subject to an internal owner UUID. Client-supplied profile IDs are not authorization.
- **Material storage:** the private Neon Object Storage bucket named `uploads`; the API issues short-lived upload and download URLs.
- **AI:** Google Gemini is called from Neon Functions. Its key must remain in server-side environment settings.

Each protected API request must have a verified Managed Auth account. SQL reads and writes are scoped to that account. Legacy records without a verified account mapping are preserved but inaccessible until reviewed. Account deletion reauthenticates, deletes the signed-in account's owned study records, queues private file cleanup for retry, then asks Neon Auth to delete the identity.

## Local development

1. Install the locked dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and configure `VITE_NEON_AUTH_URL` for the Neon branch used by the client, `STUDYNOUS_ALLOWED_ORIGINS` for the exact app origin, and only the other values needed for your local setup.
3. Apply database migrations through `012_account_deletion_cleanup.sql` with `npm run db:migrate`. This command requires `DATABASE_URL_UNPOOLED`.
4. Start the client with `npm run dev` and open `http://localhost:5173`.

By default, the client can fall back to the configured StudyNous Neon Function URLs in `src/api.ts`. Set the `NEON_FUNCTION_*_BASE_URL` values in `.env.local` to point a development build at a development branch. Keep local writes away from production data.

Neon Functions receive `DATABASE_URL`, private storage settings, and Managed Auth verification URLs from Neon when Auth is enabled. Configure `GEMINI_API_KEY` as a secret for the Functions; never add it to a `VITE_*` variable or ship it in the client bundle. Configure the production app origin in `STUDYNOUS_ALLOWED_ORIGINS` and in Neon Auth's trusted domains before deployment.

## Commands

```bash
npm run dev          # local Vite client
npm run build        # TypeScript checks and production client build
npm test             # Vitest suite
npm run db:migrate   # apply unapplied SQL migrations
```

## Core flows

- Upload and analyze PDFs, images, DOCX, text, and Markdown materials.
- Create an adaptive, topic-specific study route from a student goal and material.
- Use the selected study session in Socratic Coach, flashcards, and quizzes.
- Track quiz attempts, flashcard recall, topic mastery, focus time, and review dates.
- Browse saved materials, sessions, progress, and calendar work.

## Repository map

- `src/` — React app, UI, client API, and product-state helpers.
- `api/` — Hono API, Gemini integration, storage handling, validation, and server-side study workflows.
- `db/migrations/` — ordered Postgres migrations.
- `public/` — app visuals, motion assets, and interface artwork.
- `tasks/` — project work plans and ongoing acceptance notes.
- `output/` — demo materials generated for the recording workflow.

## Release and buyer handover

The current release gates and evidence are in [`docs/acquisition-readiness.md`](docs/acquisition-readiness.md). A buyer-facing overview and transfer checklist are in [`output/acquisition/`](output/acquisition/). Keep the listing accurate about pre-revenue status, web-only delivery, and any production state that has not been rechecked.
