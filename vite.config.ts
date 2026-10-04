import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_STUDYNOUS_API_URL': JSON.stringify(env.NEON_FUNCTION_API_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_MATERIALS_URL': JSON.stringify(env.NEON_FUNCTION_MATERIALS_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_PLANNER_URL': JSON.stringify(env.NEON_FUNCTION_PLANNER_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_COACH_URL': JSON.stringify(env.NEON_FUNCTION_COACH_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_QUIZ_URL': JSON.stringify(env.NEON_FUNCTION_QUIZ_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_FLASHCARDS_URL': JSON.stringify(env.NEON_FUNCTION_FLASHCARDS_BASE_URL),
      'import.meta.env.VITE_STUDYNOUS_CALENDAR_URL': JSON.stringify(env.NEON_FUNCTION_CALENDAR_BASE_URL),
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      watch: { ignored: ['**/.chrome-debug/**'] },
    },
  };
});
