# StudyNous

## Live phone preview

Run:

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/phone-preview.html`. React and CSS edits refresh automatically inside the portrait frame through Vite HMR.

StudyNous is the student study-session workspace defined by Dionysis's product source of truth.

## Status

Polished, responsive, semi-functional product prototype. It deliberately uses local behavior for AI and data surfaces so the complete UX can be judged before API/backend work begins.

## Visual system

- Editorial composition built around one dominant action per screen instead of dashboard-card grids
- Cormorant Garamond display typography paired with Manrope interface text
- White, ice-blue and restrained cyan palette with dark navy text
- Soft, low-contrast glass surfaces, proportional radii and intentionally varied panel geometry
- Generous responsive whitespace and asymmetric hierarchy across desktop, tablet and mobile
- Original Framer Motion and GSAP behavior preserved without timing or transition changes

## Run it

```bash
npm install
npm run dev
```

Production check:

```bash
npm run build
```

## Implemented product flows

- Adaptive dashboard with next-action hierarchy, weekly focus rhythm, revision prompts and progress
- Three-step study-session setup: real file selection, time budget, goal, and generation handoff
- AI-shaped study plan with timed blocks and an intentional retrieval sequence
- Active session workspace with running timer, progress, material canvas and task completion
- Guidance-first Socratic coach with prototype responses and prompt shortcuts
- Interactive scored quiz with hints and completion feedback
- Animated, flippable active-recall flashcards
- Research-guided break modal with 5/7/10-minute choices
- Personal study calendar with exams, sessions and spaced-revision prompts
- Connected material library and learning-progress surfaces
- Five controllable, locally generated filtered soundscapes with volume control
- Responsive layouts, keyboard focus states, reduced-motion support and minimum touch targets

## Product boundary

This phase intentionally does not connect an LLM, database, account system or cloud file storage. The UI, motion, user journeys and product behavior are ready for those integrations without requiring a redesign.

## Source of truth

- Product behavior: Dionysis's seven-page handwritten product specification
- Visual and motion behavior: [`docs/VISUAL_MOTION_SOURCE_OF_TRUTH.md`](docs/VISUAL_MOTION_SOURCE_OF_TRUTH.md)
- Color direction: [`docs/COLOR_SOURCE_OF_TRUTH.md`](docs/COLOR_SOURCE_OF_TRUTH.md)

## Local design skills

- `framer-motion-animator`
- `ui-ux-pro-max`
- `gpt-taste`

These skills are scoped to this project under `.agents/skills/`.
