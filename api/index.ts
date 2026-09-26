import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';
import { createApiApp } from './app';

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000 })
  : undefined;

if (pool) attachDatabasePool(pool);

const app = createApiApp({
  demoPasscode: process.env.DEMO_ACCESS_PASSCODE,
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL,
  pool,
});

export default app;
