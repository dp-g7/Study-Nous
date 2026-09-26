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
        DEMO_ACCESS_PASSCODE: process.env.DEMO_ACCESS_PASSCODE!,
        GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
        GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
      },
    },
  },
});
