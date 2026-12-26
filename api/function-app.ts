import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';
import { createApiApp, type ApiOptions } from './app';
import { resolveManagedAuthProfileId } from './identity';

export type ApiFunctionScope = NonNullable<ApiOptions['routeScope']>;

export function createFunctionApp(routeScope: ApiFunctionScope) {
  const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000 })
    : undefined;
  if (pool) attachDatabasePool(pool);

  return createApiApp({
    geminiApiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL,
    pool,
    routeScope,
    resolveProfileId: resolveManagedAuthProfileId,
    allowedOrigins: (process.env.STUDYNOUS_ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
  });
}
