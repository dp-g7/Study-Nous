import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  buckets: {
    uploads: { access: "private" },
  },
  functions: {
    api: {
      name: "api",
      source: "./api/index.ts",
      env: {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
        GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash",
      },
    },
    materials: {
      name: "materials",
      source: "./api/materials.ts",
      env: {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
        GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash",
      },
    },
    planner: {
      name: "planner",
      source: "./api/planner.ts",
      env: {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
        GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash",
      },
    },
    coach: {
      name: "coach",
      source: "./api/coach.ts",
      env: {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
        GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash",
      },
    },
    quiz: {
      name: "quiz",
      source: "./api/quiz.ts",
      env: { GEMINI_API_KEY: process.env.GEMINI_API_KEY!, GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash" },
    },
    flashcards: {
      name: "flashcards",
      source: "./api/flashcards.ts",
      env: { GEMINI_API_KEY: process.env.GEMINI_API_KEY!, GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.7-flash" },
    },
    calendar: {
      name: "calendar",
      source: "./api/calendar.ts",
    },
  },
});
