# StudyNous

StudyNous is a responsive study workspace with AI-guided learning, material analysis, adaptive study planning, quizzes, flashcards, a focus timer, and a calendar.

## Product status

The repository contains the web application and a Neon/Gemini backend implementation. It is currently a pre-revenue demo product, not a finished native App Store or Google Play release. The profile identity is stored in the browser and is not an authenticated account. Review the current release gates in [`docs/acquisition-readiness.md`](docs/acquisition-readiness.md) before describing the app as production-ready.

The StudyNous landing page is being prepared separately from this application repository.

## Architecture

- **Web client:** React, TypeScript, Vite, Framer Motion, and GSAP.
- **API:** Hono endpoints deployed as Neon Functions, split by materials, planner, coach, quizzes, flashcards, and calendar.
- **Database:** Neon Postgres. Schema changes live in `db/migrations/` and are applied in filename order.
- **Material storage:** the private Neon Object Storage bucket named `uploads`; the API issues short-lived upload and download URLs.
- **AI:** Google Gemini is called from Neon Functions. Its key must remain in server-side environment settings.

The browser sends a locally generated UUID in `X-StudyNous-Profile-ID`. This keeps the demo's records separated by browser profile, but it is not login or verified ownership. Do not use this as a security boundary for real student accounts or sensitive materials.

## Local development

1. Install the locked dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and fill only the values needed for your local setup.
3. Apply database migrations with `npm run db:migrate`. This command requires `DATABASE_URL_UNPOOLED`.
4. Start the client with `npm run dev` and open `http://localhost:5173`.

By default, the client can fall back to the configured StudyNous Neon Function URLs in `src/api.ts`. Set the `NEON_FUNCTION_*_BASE_URL` values in `.env.local` to point a development build at a development branch. Keep local writes away from production data.

Neon Functions receive `DATABASE_URL` and private object-storage settings from Neon. Configure `GEMINI_API_KEY` as a secret for the Functions; never add it to a `VITE_*` variable or ship it in the client bundle.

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

The current release gates and evidence are in [`docs/acquisition-readiness.md`](docs/acquisition-readiness.md). A buyer-facing overview and transfer checklist are in [`output/acquisition/`](output/acquisition/). Keep the listing accurate about pre-revenue status, web-only delivery, browser-local profile identity, and any production state that has not been rechecked.
