/// <reference types="vite/client" />

declare module '*.css';

export {};

declare global {
  interface ImportMetaEnv {
    readonly VITE_NEON_AUTH_URL?: string;
    readonly VITE_STUDYNOUS_API_URL?: string;
    readonly VITE_STUDYNOUS_MATERIALS_URL?: string;
    readonly VITE_STUDYNOUS_PLANNER_URL?: string;
    readonly VITE_STUDYNOUS_COACH_URL?: string;
    readonly VITE_STUDYNOUS_QUIZ_URL?: string;
    readonly VITE_STUDYNOUS_FLASHCARDS_URL?: string;
    readonly VITE_STUDYNOUS_CALENDAR_URL?: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}
