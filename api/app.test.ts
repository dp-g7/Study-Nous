import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createApiApp as createRawApiApp, getStudyMaterialContext, type ApiOptions } from './app';

const fixtureProfileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
function createApiApp(options: ApiOptions = {}) {
  return createRawApiApp({ ...options, resolveProfileId: options.resolveProfileId ?? ((request) => request.headers.get('x-studynous-profile-id') ?? fixtureProfileId) });
}

describe('Neon API entry', () => {
  it('uses the active goal\'s attached materials instead of unrelated selected materials', async () => {
    const linkedMaterial = { id: 'a69c7059-a13e-4e14-b801-b2699115091b', title: 'Physics notes', summary: 'Forces and motion.', extractedText: 'Newton\'s laws.', status: 'ready' };
    const queries: string[] = [];
    const pool = {
      query: async (sql: string) => {
        queries.push(sql);
        return sql.includes('goal_materials')
          ? { rows: [linkedMaterial], rowCount: 1 }
          : { rows: [], rowCount: 0 };
      },
    } as unknown as Pool;

    const context = await getStudyMaterialContext(pool, fixtureProfileId, ['d81ad10e-81e0-4d45-9b81-65f3c716d23c'], '0e7f0b10-dc65-49ae-bcd8-d6545295f38b');

    expect(context.materialIds).toEqual([linkedMaterial.id]);
    expect(context.text).toContain('Newton\'s laws.');
    expect(queries[0]).toContain('goal_materials');
  });

  it('combines only the active goal material and files explicitly attached to the chat thread', async () => {
    const linked = { id: 'a69c7059-a13e-4e14-b801-b2699115091b', title: 'Physics notes', summary: 'Forces and motion.', extractedText: 'Newton\'s laws.', status: 'ready' };
    const attachment = { id: 'd81ad10e-81e0-4d45-9b81-65f3c716d23c', title: 'Worksheet', summary: 'Practice sheet.', extractedText: 'Three practice problems.', status: 'ready' };
    const pool = {
      query: async (sql: string) => sql.includes('goal_materials')
        ? { rows: [linked], rowCount: 1 }
        : sql.includes('ANY($1::uuid[])') ? { rows: [attachment], rowCount: 1 } : { rows: [], rowCount: 0 },
    } as unknown as Pool;

    const context = await getStudyMaterialContext(pool, fixtureProfileId, [attachment.id], '0e7f0b10-dc65-49ae-bcd8-d6545295f38b', { allowRecentFallback: false, includeSelectedWithGoal: true });

    expect(context.materialIds).toEqual([linked.id, attachment.id]);
    expect(context.text).toContain('Newton\'s laws.');
    expect(context.text).toContain('Three practice problems.');
  });

  it('does not pull recent global files into an unscoped chat', async () => {
    const queries: string[] = [];
    const pool = { query: async (sql: string) => { queries.push(sql); return { rows: [], rowCount: 0 }; } } as unknown as Pool;

    const context = await getStudyMaterialContext(pool, fixtureProfileId, [], undefined, { allowRecentFallback: false });

    expect(context).toEqual({ text: '', materialIds: [] });
    expect(queries).toHaveLength(0);
  });

  it('does not replace a goal with no attached materials with unrelated recent files', async () => {
    const queries: string[] = [];
    const pool = { query: async (sql: string) => { queries.push(sql); return { rows: [], rowCount: 0 }; } } as unknown as Pool;

    const context = await getStudyMaterialContext(pool, fixtureProfileId, [], '0e7f0b10-dc65-49ae-bcd8-d6545295f38b');

    expect(context).toEqual({ text: '', materialIds: [] });
    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain('goal_materials');
  });

  it('leaves the health route public', async () => {
    const app = createApiApp();
    const response = await app.request('/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, service: 'studynous-api' });
  });

  it('rejects a spoofed profile header when no verified identity is supplied', async () => {
    const app = createRawApiApp({ resolveProfileId: () => null });
    const response = await app.request('/api/bootstrap', { headers: { 'x-studynous-profile-id': fixtureProfileId } });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: 'AUTH_REQUIRED' } });
  });

  it('uses only the verified identity when a request supplies a different profile header', async () => {
    const verifiedProfileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const spoofedProfileId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const calls: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = { query: async (sql: string, params?: unknown[]) => { calls.push({ sql, params }); return { rows: [], rowCount: 0 }; } } as unknown as Pool;
    const app = createRawApiApp({ pool, resolveProfileId: () => verifiedProfileId });
    const response = await app.request('/api/bootstrap', { headers: { 'x-studynous-profile-id': spoofedProfileId } });

    expect(response.status).toBe(200);
    expect(calls.some(({ sql, params }) => sql.includes('FROM materials WHERE owner_profile_id = $1') && params?.[0] === verifiedProfileId)).toBe(true);
    expect(calls.every(({ params }) => !params?.includes(spoofedProfileId))).toBe(true);
  });

  it('rejects a goal deadline beyond the end of next year at the API boundary', async () => {
    const app = createApiApp({ pool: {} as Pool, now: () => new Date('2026-09-29T12:00:00.000Z') });
    const response = await app.request('/api/goals', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': '7c4ad68f-145d-43db-9959-9ef3e0f16bc7' },
      body: JSON.stringify({
        title: 'Physics exam', subject: 'Physics', objective: 'Prepare for an exam',
        deadline: '2555-09-30', minutesPerDay: 50, materialIds: [],
      }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_DEADLINE' } });
  });

  it('keeps Gemini feature routes inside their dedicated Function scopes', async () => {
    const materialApp = createApiApp({ routeScope: 'materials' });
    const plannerApp = createApiApp({ routeScope: 'planner' });
    const coachApp = createApiApp({ routeScope: 'coach' });
    const quizApp = createApiApp({ routeScope: 'quiz' });
    const flashcardApp = createApiApp({ routeScope: 'flashcards' });
    const calendarApp = createApiApp({ routeScope: 'calendar' });
    const coreApp = createApiApp({ routeScope: 'api' });

    expect((await materialApp.request('/api/ai/chat', { method: 'POST' })).status).toBe(404);
    expect((await plannerApp.request('/api/materials/upload-url', { method: 'POST' })).status).toBe(404);
    expect((await coachApp.request('/api/goals', { method: 'POST' })).status).toBe(404);
    expect((await coreApp.request('/api/ai/chat', { method: 'POST' })).status).toBe(404);
    expect((await coreApp.request('/api/bootstrap')).status).toBe(503);
    expect((await coachApp.request('/api/ai/quizzes', { method: 'POST' })).status).toBe(404);
    expect((await quizApp.request('/api/ai/chat', { method: 'POST' })).status).toBe(404);
    expect((await flashcardApp.request('/api/ai/quizzes', { method: 'POST' })).status).toBe(404);
    expect((await calendarApp.request('/api/ai/chat', { method: 'POST' })).status).toBe(404);
    expect((await coachApp.request('/health')).status).toBe(200);
  });

  it('accepts each feature route only in its intended Function scope', async () => {
    const probes = [
      ['materials', 'POST', '/api/materials/upload-url'],
      ['planner', 'POST', '/api/goals'],
      ['planner', 'GET', '/api/focus-sessions/active'],
      ['coach', 'POST', '/api/ai/chat'],
      ['quiz', 'POST', '/api/ai/quizzes'],
      ['flashcards', 'POST', '/api/ai/flashcards'],
      ['calendar', 'GET', '/api/calendar'],
    ] as const;

    for (const [routeScope, method, path] of probes) {
      const app = createApiApp({ routeScope });
      const response = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });

      expect(response.status, `${routeScope} should own ${path}`).not.toBe(404);
      if (response.status >= 400) expect(await response.json()).not.toMatchObject({ error: { code: 'ROUTE_NOT_FOUND' } });
    }
  });

  it('does not register the legacy access endpoint', async () => {
    const app = createApiApp();
    const response = await app.request('/access', { method: 'POST' });

    expect(response.status).toBe(404);
  });

  it('does not register Research Break routes after removing that feature', async () => {
    const app = createApiApp();
    expect((await app.request('/api/research-breaks', { method: 'POST' })).status).toBe(404);
  });

  it('does not complete a planned block before the student starts it', async () => {
    const client = { query: async () => ({ rows: [], rowCount: 0 }), release: () => undefined };
    const app = createApiApp({ pool: { connect: async () => client } as unknown as Pool });
    const response = await app.request('/api/study-sessions/a69c7059-a13e-4e14-b801-b2699115091b/complete', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': '7c4ad68f-145d-43db-9959-9ef3e0f16bc7' }, body: JSON.stringify({ actualMinutes: 10 }),
    });
    expect(response.status).toBe(409);
  });

  it('starts only a session owned by the requesting local profile', async () => {
    const id = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const client = { query: async (sql: string, params?: unknown[]) => { statements.push({ sql, params }); return { rows: [], rowCount: 0 }; }, release: () => undefined };
    const pool = { connect: async () => client } as unknown as Pool;
    const app = createApiApp({ pool });
    const response = await app.request(`/api/study-sessions/${id}/start`, { method: 'POST', headers: { 'x-studynous-profile-id': profileId } });
    expect(response.status).toBe(409);
    const candidate = statements.find((entry) => entry.sql.includes('SELECT id, owner_profile_id'));
    expect(candidate?.sql).toContain('owner_profile_id');
    expect(candidate?.params).toEqual([id, profileId]);
    expect(statements.some((entry) => entry.sql.startsWith("UPDATE study_sessions SET status = 'planned'"))).toBe(false);
  });

  it('makes the newly started plan step the profile’s only active session', async () => {
    const id = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const previousId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const client = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('SELECT id, owner_profile_id')) return { rows: [{ id, ownerProfileId: profileId }], rowCount: 1 };
        if (sql.startsWith("UPDATE study_sessions SET status = 'in_progress'")) return { rows: [{ id, goalId: 'goal-1', topicId: 'topic-1', title: 'Learn: Cell structure', kind: 'learn', estimatedMinutes: 25, scheduledAt: '2026-09-29T12:00:00.000Z', status: 'in_progress' }], rowCount: 1 };
        if (sql.startsWith("UPDATE study_sessions SET status = 'planned'")) return { rows: [{ id: previousId }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const app = createApiApp({ pool: { connect: async () => client } as unknown as Pool });

    const response = await app.request(`/api/study-sessions/${id}/start`, { method: 'POST', headers: { 'x-studynous-profile-id': profileId } });
    const result = await response.json();
    const releasePrevious = statements.findIndex((entry) => entry.sql.startsWith("UPDATE study_sessions SET status = 'planned'"));
    const startRequested = statements.findIndex((entry) => entry.sql.startsWith("UPDATE study_sessions SET status = 'in_progress'"));

    expect(response.status).toBe(200);
    expect(releasePrevious).toBeGreaterThan(-1);
    expect(startRequested).toBeGreaterThan(releasePrevious);
    expect(statements[releasePrevious].params).toEqual([id, profileId]);
    expect(statements.some((entry) => entry.sql.includes('pg_advisory_xact_lock'))).toBe(true);
    expect(result.session).toMatchObject({ id, status: 'in_progress' });
  });

  it('normalizes idle in-progress sessions before returning bootstrap state', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const staleId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('SELECT id, status, updated_at AS "updatedAt" FROM study_sessions')) {
          return { rows: [{ id: staleId, status: 'in_progress', updatedAt: '2026-09-28T23:59:59.000Z' }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      },
    } as unknown as Pool;
    const app = createApiApp({ pool, now: () => new Date('2026-09-29T12:00:00.000Z') });

    const response = await app.request('/api/bootstrap', { headers: { 'x-studynous-profile-id': profileId } });
    const updateIndex = statements.findIndex((entry) => entry.sql.startsWith("UPDATE study_sessions SET status = 'planned'"));
    const bootstrapSessionsIndex = statements.findIndex((entry) => entry.sql.includes('scheduled_at >= now() - interval'));

    expect(response.status).toBe(200);
    expect(updateIndex).toBeGreaterThan(-1);
    expect(bootstrapSessionsIndex).toBeGreaterThan(updateIndex);
    expect(statements[updateIndex].params).toEqual([[staleId], '2026-09-29T12:00:00.000Z', '2026-09-29T00:00:00.000Z', profileId]);
  });

  it('deletes a study session through its resource route', async () => {
    const id = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = { query: async (sql: string, params?: unknown[]) => { statements.push({ sql, params }); return { rows: [{ id }], rowCount: 1 }; } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/study-sessions/${id}`, { method: 'DELETE', headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(204);
    expect(statements[0].sql).toMatch(/^DELETE FROM study_sessions/);
    expect(statements[0].sql).toContain('owner_profile_id');
    expect(statements[0].params).toEqual([id, profileId]);
  });

  it('keeps a study session that still owns chat history', async () => {
    const id = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: string[] = [];
    const pool = { query: async (sql: string) => { statements.push(sql); return sql.startsWith('DELETE FROM study_sessions') ? { rows: [], rowCount: 0 } : { rows: [{ id }], rowCount: 1 }; } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/study-sessions/${id}`, { method: 'DELETE', headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'STUDY_SESSION_HAS_CHATS' } });
    expect(statements[0]).toContain('NOT EXISTS (SELECT 1 FROM chat_threads');
  });

  it('deletes a saved chat thread through its resource route', async () => {
    const id = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = { query: async (sql: string, params?: unknown[]) => { statements.push({ sql, params }); return { rows: [{ id }], rowCount: 1 }; } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/chat/threads/${id}?studySessionId=${sessionId}`, { method: 'DELETE', headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(204);
    expect(statements[0].sql).toMatch(/^DELETE FROM chat_threads/);
    expect(statements[0].params).toEqual([id, sessionId, profileId]);
  });

  it('returns a not-found error when deleting an absent chat thread', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const pool = { query: async () => ({ rows: [], rowCount: 0 }) } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/chat/threads/0e7f0b10-dc65-49ae-bcd8-d6545295f38b?studySessionId=a69c7059-a13e-4e14-b801-b2699115091b', { method: 'DELETE', headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'THREAD_NOT_FOUND' } });
  });

  it('requires an explicit account-data deletion confirmation before accessing the database', async () => {
    let connected = false;
    const app = createApiApp({ pool: { connect: async () => { connected = true; throw new Error('unexpected database access'); } } as unknown as Pool });

    const response = await app.request('/api/account/data', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ confirmation: 'no' }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'ACCOUNT_DELETE_CONFIRMATION_REQUIRED' } });
    expect(connected).toBe(false);
  });

  it('refuses account cleanup when owned rows point at another profile’s data', async () => {
    const statements: string[] = [];
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
        return sql.includes('hasBoundaryConflict') ? { rows: [{ hasBoundaryConflict: true }], rowCount: 1 } : { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const app = createApiApp({ pool: { connect: async () => client } as unknown as Pool });

    const response = await app.request('/api/account/data', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ confirmation: 'DELETE MY STUDY DATA' }),
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'ACCOUNT_DATA_BOUNDARY_CONFLICT' } });
    expect(statements.some((sql) => sql.startsWith('DELETE FROM'))).toBe(false);
    expect(statements.at(-1)).toBe('ROLLBACK');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(statements.find((sql) => sql.includes('hasBoundaryConflict'))).toContain('owned_topics');
    expect(statements.find((sql) => sql.includes('hasBoundaryConflict'))).toContain('storage_key');
  });

  it('deletes only the signed-in profile data and retries private-file cleanup from durable jobs', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const deletedObjects: string[] = [];
    const client = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('hasBoundaryConflict')) return { rows: [{ hasBoundaryConflict: false }], rowCount: 1 };
        if (sql.startsWith('SELECT storage_key FROM materials')) return { rows: [{ storageKey: 'materials/private-one' }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = {
      connect: async () => client,
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        return sql.startsWith('SELECT storage_key AS "storageKey" FROM account_deletion_storage_jobs')
          ? { rows: [{ storageKey: 'materials/private-one' }], rowCount: 1 }
          : { rows: [], rowCount: 1 };
      },
    } as unknown as Pool;
    const app = createApiApp({ pool, deleteStoredMaterial: async (key) => { deletedObjects.push(key); } });

    const response = await app.request('/api/account/data', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ confirmation: 'DELETE MY STUDY DATA' }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ dataDeleted: true });
    expect(deletedObjects).toEqual(['materials/private-one']);
    const ownerDeletes = statements.filter(({ sql }) => sql.startsWith('DELETE FROM') && !sql.includes('account_deletion_storage_jobs') && !sql.startsWith('DELETE FROM research_breaks'));
    expect(ownerDeletes.length).toBeGreaterThanOrEqual(8);
    expect(ownerDeletes.every(({ sql }) => sql.includes('owner_profile_id = $1'))).toBe(true);
    expect(ownerDeletes.every(({ params }) => params?.[0] === profileId)).toBe(true);
    const researchBreakDelete = statements.find(({ sql }) => sql.startsWith('DELETE FROM research_breaks'));
    expect(researchBreakDelete?.sql).toContain('study_sessions WHERE owner_profile_id = $1');
    expect(researchBreakDelete?.params).toEqual([profileId]);
    expect(statements.some(({ sql }) => sql.includes('INSERT INTO account_deletion_storage_jobs'))).toBe(true);
    expect(statements.some(({ sql }) => sql === 'COMMIT')).toBe(true);
  });

  it('keeps failed private-file cleanup jobs available for a later retry', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: string[] = [];
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
        return sql.includes('hasBoundaryConflict') ? { rows: [{ hasBoundaryConflict: false }], rowCount: 1 } : { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = {
      connect: async () => client,
      query: async (sql: string) => {
        statements.push(sql);
        return sql.startsWith('SELECT storage_key AS "storageKey" FROM account_deletion_storage_jobs')
          ? { rows: [{ storageKey: 'materials/retry-me' }], rowCount: 1 }
          : { rows: [], rowCount: 0 };
      },
    } as unknown as Pool;
    const app = createApiApp({ pool, deleteStoredMaterial: async () => { throw new Error('storage offline'); } });

    const response = await app.request('/api/account/data', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ confirmation: 'DELETE MY STUDY DATA' }),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: 'ACCOUNT_DATA_CLEANUP_PENDING' } });
    expect(statements.some((sql) => sql === 'COMMIT')).toBe(true);
    expect(statements.some((sql) => sql.startsWith('DELETE FROM account_deletion_storage_jobs'))).toBe(false);
  });

  it('loads a saved chat thread and its messages in chronological order', async () => {
    const threadId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const messages = [
      { id: 'm1', role: 'user', content: 'What is osmosis?', createdAt: '2026-09-25T10:00:00.000Z' },
      { id: 'm2', role: 'assistant', content: 'Let’s reason from water movement.', createdAt: '2026-09-25T10:00:01.000Z' },
    ];
    const pool = {
      query: async (sql: string) => sql.startsWith('SELECT t.id, t.mode, t.title')
        ? { rows: [{ id: threadId, mode: 'socratic', title: 'Osmosis', studySessionId: sessionId }], rowCount: 1 }
        : sql.includes('chat_thread_materials')
          ? { rows: [], rowCount: 0 }
          : { rows: messages, rowCount: messages.length },
    } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/chat/threads/${threadId}?studySessionId=${sessionId}`, { headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ thread: { id: threadId, mode: 'socratic', title: 'Osmosis', studySessionId: sessionId }, messages, materials: [] });
  });

  it('lists only chats belonging to the requested study session', async () => {
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    let query = '';
    let params: unknown[] | undefined;
    const pool = { query: async (sql: string, values?: unknown[]) => { query = sql; params = values; return { rows: [{ id: 'chat-a', studySessionId: sessionId }], rowCount: 1 }; } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/chat/threads?studySessionId=${sessionId}`, { headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(200);
    expect(query).toContain('WHERE t.study_session_id IS NOT DISTINCT FROM $1::uuid');
    expect(query).toContain('owner_profile_id = $2');
    expect(params).toEqual([sessionId, profileId]);
    expect(await response.json()).toMatchObject({ threads: [{ studySessionId: sessionId }] });
  });

  it('lists general chats using a null-safe session context', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    let query = ''; let params: unknown[] | undefined;
    const thread = { id: 'chat-general', studySessionId: null };
    const app = createApiApp({ pool: { query: async (sql: string, values?: unknown[]) => { query = sql; params = values; return { rows: [thread], rowCount: 1 }; } } as unknown as Pool });
    const response = await app.request('/api/chat/threads?studySessionId=', { headers: { 'x-studynous-profile-id': profileId } });
    expect(response.status).toBe(200);
    expect(query).toContain('study_session_id IS NOT DISTINCT FROM $1::uuid');
    expect(params).toEqual([null, profileId]);
    expect(await response.json()).toEqual({ threads: [thread] });
  });

  it('keeps legacy sessionless chats untouched and blocks them from acquiring session context', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const threadId = '2c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = []; const prompts: string[] = [];
    const thread = { id: threadId, mode: 'productive', title: 'What is a cell?', goalId: null, studySessionId: null, materialId: null };
    const row = (rows: unknown[]) => ({ rows, rowCount: rows.length });
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('FROM chat_threads t LEFT JOIN study_sessions')) return row([thread]);
        if (sql.includes('FROM chat_threads WHERE id = $1')) return row([thread]);
        if (sql.includes('FROM chat_thread_materials') || sql.includes('FROM chat_messages')) return row([]);
        return row([]);
      },
      connect: async () => ({ query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.startsWith('INSERT INTO chat_messages')) return row([
          { id: 'message-user', role: 'user', content: 'What is a cell?', createdAt: '2026-09-29T10:00:00.000Z' },
          { id: 'message-assistant', role: 'assistant', content: 'A cell is the basic unit of life.', createdAt: '2026-09-29T10:00:01.000Z' },
        ]);
        return row([]);
      }, release: () => undefined }),
    } as unknown as Pool;
    const app = createApiApp({ pool, geminiGenerate: async ({ prompt }) => { prompts.push(prompt); return 'A cell is the basic unit of life.'; } });
    const created = await app.request('/api/ai/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId }, body: JSON.stringify({ threadId, message: 'What is a cell?', mode: 'productive', studySessionId: null }) });
    expect(created.status).toBe(409);
    expect(await created.json()).toMatchObject({ error: { code: 'THREAD_SESSION_MISMATCH' } });
    expect(statements.some((entry) => entry.sql.startsWith('INSERT INTO chat_threads'))).toBe(false);
    expect(prompts).toHaveLength(0);
    expect(statements.every((entry) => !entry.sql.startsWith('INSERT INTO chat_messages') && !entry.sql.includes('chat_thread_materials'))).toBe(true);
    const reloaded = await app.request('/api/chat/threads/' + threadId + '?studySessionId=', { headers: { 'x-studynous-profile-id': profileId } });
    expect(reloaded.status).toBe(200);
    expect(await reloaded.json()).toMatchObject({ thread: { id: threadId, studySessionId: null }, messages: [], materials: [] });
    expect(statements.some((entry) => entry.sql.includes('study_session_id IS NOT DISTINCT FROM $2::uuid'))).toBe(true);
  });

  it('requires a selected study session before creating a new chat thread', async () => {
    const statements: string[] = [];
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const pool = { query: async (sql: string) => { statements.push(sql); return { rows: [], rowCount: 0 }; } } as unknown as Pool;
    const app = createApiApp({ pool, geminiGenerate: async () => { throw new Error('Gemini should not be called.'); } });

    const response = await app.request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ message: 'Explain cell division.', mode: 'productive' }),
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'STUDY_SESSION_REQUIRED' } });
    expect(statements.some((sql) => sql.startsWith('INSERT INTO chat_threads'))).toBe(false);
  });

  it('builds AI context only from the resolved session, its topic, materials, goal, and current chat', async () => {
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const goalId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const topicId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const materialId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const threadId = '2c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const unrelatedSession = '3c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const unrelatedGoal = '4c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const unrelatedTopic = '5c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const unrelatedMaterial = '6c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const aiPrompts: string[] = [];
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const row = (rows: unknown[]) => ({ rows, rowCount: rows.length });
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('FROM study_sessions WHERE id = $1')) return row([{ id: sessionId, title: 'Cell Division', goalId, topicId, materialId }]);
        if (sql.includes('FROM chat_threads WHERE id = $1')) return row([]);
        if (sql.startsWith('INSERT INTO chat_threads')) return row([{ id: threadId }]);
        if (sql.includes('SELECT material_id AS "materialId" FROM chat_thread_materials')) return row([]);
        if (sql.includes('SELECT role, content FROM chat_messages')) return row([]);
        if (sql.includes('FROM topics t WHERE t.id = $1')) return row([{ title: 'Mitosis', mastery: 0.62, nextReviewAt: null }]);
        if (sql.includes('FROM study_goals WHERE id = $1')) return row([{ title: 'Biology', objective: 'Understand how cells divide.' }]);
        if (sql.includes('FROM materials WHERE id = ANY($1::uuid[])')) {
          expect(params?.[0]).toEqual([materialId]);
          return row([{ id: materialId, title: 'Cell notes', summary: 'Mitosis overview', extractedText: 'Chromosomes separate during mitosis.', analysis: null }]);
        }
        return row([]);
      },
      connect: async () => ({
        query: async (sql: string, params?: unknown[]) => {
          statements.push({ sql, params });
          if (sql.startsWith('INSERT INTO chat_messages')) return row([
            { id: 'message-user', role: 'user', content: 'Explain mitosis.', createdAt: '2026-09-29T10:00:00.000Z' },
            { id: 'message-assistant', role: 'assistant', content: 'Mitosis divides a cell.', createdAt: '2026-09-29T10:00:01.000Z' },
          ]);
          return row([]);
        },
        release: () => undefined,
      }),
    } as unknown as Pool;
    const app = createApiApp({
      pool,
      geminiGenerate: async (request) => { aiPrompts.push(request.prompt); return 'Mitosis separates duplicated chromosomes.'; },
    });

    const response = await app.request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ message: 'Explain mitosis.', mode: 'productive', studySessionId: sessionId }),
    });

    expect(response.status).toBe(200);
    expect(aiPrompts).toHaveLength(1);
    expect(aiPrompts[0]).toContain('Cell Division');
    expect(aiPrompts[0]).toContain('Biology');
    expect(aiPrompts[0]).toContain('objective: Understand how cells divide.');
    expect(aiPrompts[0]).toContain('Mitosis');
    expect(aiPrompts[0]).toContain('Chromosomes separate during mitosis.');
    expect(aiPrompts[0]).not.toContain(unrelatedSession);
    expect(aiPrompts[0]).not.toContain(unrelatedGoal);
    expect(aiPrompts[0]).not.toContain(unrelatedTopic);
    expect(aiPrompts[0]).not.toContain(unrelatedMaterial);
    const materialQuery = statements.find((entry) => entry.sql.includes('FROM materials WHERE id = ANY($1::uuid[])'));
    expect(materialQuery?.params).toEqual([[materialId], profileId]);
    const topicQuery = statements.find((entry) => entry.sql.includes('FROM topics t WHERE t.id = $1'));
    expect(topicQuery?.params).toEqual([topicId, goalId, profileId]);
    const goalQuery = statements.find((entry) => entry.sql.includes('FROM study_goals WHERE id = $1'));
    expect(goalQuery?.params).toEqual([goalId, profileId]);
    expect(statements.some((entry) => entry.sql.includes("UPDATE study_sessions SET updated_at = now() WHERE id = $1 AND status = 'in_progress'") && entry.params?.[0] === sessionId)).toBe(true);
  });

  it('includes only the selected session goal materials alongside its own attached material', async () => {
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const goalId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const sessionMaterialId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const goalMaterialId = '3c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const unrelatedMaterialId = '6c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const threadId = '2c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const prompts: string[] = [];
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const row = (rows: unknown[]) => ({ rows, rowCount: rows.length });
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('FROM study_sessions WHERE id = $1')) return row([{ id: sessionId, title: 'Cell Division', goalId, topicId: null, materialId: sessionMaterialId }]);
        if (sql.includes('FROM chat_threads WHERE id = $1')) return row([]);
        if (sql.startsWith('INSERT INTO chat_threads')) return row([{ id: threadId }]);
        if (sql.includes('FROM chat_thread_materials')) return row([]);
        if (sql.includes('FROM chat_messages')) return row([]);
        if (sql.includes('FROM goal_materials gm')) {
          expect(params).toEqual([goalId, profileId]);
          return row([
            { id: sessionMaterialId, title: 'Cell notes', summary: 'Mitosis overview', extractedText: 'Chromosomes separate.', analysis: null, status: 'ready' },
            { id: goalMaterialId, title: 'Division worksheet', summary: 'Practice on cell division.', extractedText: 'Daughter cells receive chromosomes.', analysis: null, status: 'ready' },
          ]);
        }
        if (sql.includes('FROM materials WHERE id = ANY($1::uuid[])')) {
          expect(params?.[0]).toEqual([sessionMaterialId]);
          return row([{ id: sessionMaterialId, title: 'Cell notes', summary: 'Mitosis overview', extractedText: 'Chromosomes separate.', analysis: null }]);
        }
        if (sql.includes('FROM topics t WHERE t.id = $1')) return row([]);
        if (sql.includes('FROM study_goals WHERE id = $1')) return row([{ title: 'Biology', objective: 'Understand cell division.' }]);
        return row([]);
      },
      connect: async () => ({ query: async (sql: string) => {
        statements.push({ sql });
        if (sql.startsWith('INSERT INTO chat_messages')) return row([
          { id: 'message-user', role: 'user', content: 'Help with cell division.', createdAt: '2026-09-29T10:00:00.000Z' },
          { id: 'message-assistant', role: 'assistant', content: 'Start with the stages.', createdAt: '2026-09-29T10:00:01.000Z' },
        ]);
        return row([]);
      }, release: () => undefined }),
    } as unknown as Pool;
    const app = createApiApp({ pool, geminiGenerate: async ({ prompt }) => { prompts.push(prompt); return 'Start with the stages.'; } });

    const response = await app.request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ message: 'Help with cell division.', mode: 'productive', studySessionId: sessionId }),
    });

    expect(response.status).toBe(200);
    expect(prompts[0]).toContain('Daughter cells receive chromosomes.');
    expect(prompts[0]).not.toContain(unrelatedMaterialId);
    expect(statements.some((entry) => entry.sql.includes('FROM goal_materials gm') && entry.params?.[0] === goalId)).toBe(true);
  });

  it('does not load a saved chat when an explicitly selected study session does not match', async () => {
    const threadId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    let query = '';
    let params: unknown[] | undefined;
    const pool = { query: async (sql: string, values?: unknown[]) => { query = sql; params = values; return { rows: [], rowCount: 0 }; } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/chat/threads/${threadId}?studySessionId=${sessionId}`, { headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(404);
    expect(query).toContain('WHERE t.id = $1 AND t.study_session_id IS NOT DISTINCT FROM $2::uuid');
    expect(params).toEqual([threadId, sessionId, profileId]);
    expect(await response.json()).toMatchObject({ error: { code: 'THREAD_NOT_FOUND' } });
  });

  it('rejects continuing a chat in a different session before loading any chat context', async () => {
    const sessionA = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const sessionB = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const threadId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: string[] = [];
    const pool = { query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes('FROM study_sessions')) return { rows: [{ id: sessionB, title: 'Functions', goalId: null, topicId: null, materialId: null }], rowCount: 1 };
      if (sql.includes('FROM chat_threads')) return { rows: [{ id: threadId, mode: 'socratic', goalId: null, studySessionId: sessionA, materialId: null }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ threadId, message: 'What is a function?', mode: 'socratic', studySessionId: sessionB }),
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'THREAD_SESSION_MISMATCH' } });
    expect(statements).toHaveLength(2);
    expect(statements.every((sql) => !sql.includes('chat_messages') && !sql.includes('chat_thread_materials'))).toBe(true);
  });

  it('shows only explicitly added Calendar work, never generated plan sessions', async () => {
    const goalId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        return sql.includes("status <> 'cancelled'")
          ? sql.includes('s.is_manual_calendar_event = true')
            ? { rows: [{ id: 'manual-event', goalId: null, kind: 'learn', title: 'My study work', scheduledAt: '2026-09-10T12:00:00.000Z', estimatedMinutes: 30, status: 'planned', isManualCalendarEvent: true }], rowCount: 1 }
            : { rows: [{ id: 'generated-plan-step', goalId, topicId: 'topic-1', kind: 'learn', title: 'Read topic notes', description: 'Explain the idea.', scheduledAt: '2026-09-10T12:00:00.000Z', estimatedMinutes: 20, status: 'planned', isManualCalendarEvent: false }], rowCount: 1 }
          : { rows: [{ id: goalId, title: 'Physics', subject: 'Physics', deadline: '2026-09-30', status: 'active' }], rowCount: 1 };
      },
    } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/calendar?start=2026-09-01&end=2026-09-30&goalId=${goalId}`, { headers: { 'x-studynous-profile-id': 'a69c7059-a13e-4e14-b801-b2699115091b' } });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0]).toMatchObject({ id: 'manual-event', isManualCalendarEvent: true });
    const calendarQuery = statements.find((entry) => entry.sql.includes("status <> 'cancelled'"));
    expect(calendarQuery?.params).toEqual(['2026-09-01', '2026-09-30', 'a69c7059-a13e-4e14-b801-b2699115091b']);
    expect(calendarQuery?.sql).toContain("status <> 'cancelled'");
    expect(calendarQuery?.sql).toContain('s.is_manual_calendar_event = true');
    expect(calendarQuery?.sql).not.toContain('s.is_manual_calendar_event = false');
    expect(calendarQuery?.sql).not.toContain('$4');
  });

  it('creates one manually requested calendar study session without invoking planning', async () => {
    const id = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = { query: async (sql: string, params?: unknown[]) => {
      statements.push({ sql, params });
      return { rows: [{ id, title: 'Cell transport', kind: 'practice', workType: 'quiz', calendarDate: '2026-10-04', calendarTime: '14:30', scheduledAt: '2026-10-04T11:30:00.000Z', estimatedMinutes: 45, status: 'planned' }], rowCount: 1 };
    } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/calendar/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ topic: 'Cell transport', date: '2026-10-04', time: '14:30', scheduledAt: '2026-10-04T11:30:00.000Z', timeZone: 'Europe/Athens', durationMinutes: 45, type: 'quiz' }),
    });

    expect(response.status).toBe(201);
    expect(statements).toHaveLength(1);
    expect(statements[0].sql).toContain('INSERT INTO study_sessions');
    expect(statements[0].params).toContain(profileId);
    expect(statements[0].params).toContain('quiz');
    expect(statements[0].params).toContain('2026-10-04');
    expect(statements[0].params).toContain('14:30');
    expect((await response.json()).session).toMatchObject({ id, title: 'Cell transport', workType: 'quiz', calendarDate: '2026-10-04', calendarTime: '14:30', estimatedMinutes: 45 });
  });

  it('replaces an old vague quiz hint with a grounded, answer-safe hint for the owned question', async () => {
    const quizId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const questionId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const generationRequests: Array<{ prompt: string; systemInstruction?: string }> = [];
    const pool = { query: async (sql: string, params?: unknown[]) => {
      statements.push({ sql, params });
      if (sql.includes('FROM quiz_questions q JOIN quiz_sets')) return { rows: [{
        question: 'What moves across the selectively permeable membrane during osmosis?',
        options: ['Water', 'Glucose', 'Protein', 'Oxygen'],
        correctIndex: 0,
        hint: 'Think carefully and choose the best option.',
        correctExplanation: 'Water moves across the membrane toward a higher solute concentration.',
        optionExplanations: ['Water is the solvent that moves during osmosis.', 'Glucose is a solute.', 'Protein does not define osmosis.', 'Oxygen is not the solvent.'],
        materialId: 'a69c7059-a13e-4e14-b801-b2699115091b',
        goalId: null,
      }], rowCount: 1 };
      if (sql.includes('FROM materials WHERE id = ANY')) return { rows: [{
        id: 'a69c7059-a13e-4e14-b801-b2699115091b', title: 'Osmosis notes', summary: 'Osmosis is water moving through a selectively permeable membrane.', extractedText: 'Water moves toward the side with a higher solute concentration.', analysis: null,
      }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    } } as unknown as Pool;
    const app = createApiApp({ pool, geminiGenerate: async (request) => {
      generationRequests.push(request);
      return JSON.stringify({ hint: 'Focus on solvent movement through the selectively permeable membrane toward the more concentrated side.' });
    } });

    const response = await app.request(`/api/quizzes/${quizId}/questions/${questionId}/hint`, {
      headers: { 'x-studynous-profile-id': profileId },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hint: 'Focus on solvent movement through the selectively permeable membrane toward the more concentrated side.' });
    expect(generationRequests.at(-1)?.prompt).toContain('What moves across the selectively permeable membrane during osmosis?');
    expect(generationRequests.at(-1)?.prompt).toContain('A. Water');
    expect(generationRequests.at(-1)?.prompt).toContain('Water moves toward the side with a higher solute concentration.');
    expect(statements[0].sql).toContain('qs.owner_profile_id = $3');
    expect(statements[0].params).toEqual([quizId, questionId, profileId]);
    const hintUpdate = statements.find((entry) => entry.sql.startsWith('UPDATE quiz_questions q SET hint'));
    expect(hintUpdate?.params).toEqual([quizId, questionId, expect.any(String), profileId]);
  });

  it('grades quiz answers on the server and feeds the result into mastery and activity', async () => {
    const quizId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const profileId = fixtureProfileId;
    const questionId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const topicId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const goalId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const statements: Array<{ sql: string; params?: unknown[] }> = [];
    const client = {
      query: async (sql: string, params?: unknown[]) => {
        statements.push({ sql, params });
        if (sql.includes('FROM quiz_questions') && sql.includes('FOR UPDATE')) {
          return { rows: [{ id: questionId, topicId, options: ['A', 'B', 'C', 'D'], correctIndex: 1, hint: 'Consider water movement.', explanation: 'Osmosis is water moving across a selectively permeable membrane.' }], rowCount: 1 };
        }
        if (sql.includes('FROM topics') && sql.includes('FOR UPDATE')) {
          return { rows: [{ mastery: 0.4, attempts: 1, correctAttempts: 1, intervalDays: 1, easeFactor: 2.3, repetitions: 1, goalId }], rowCount: 1 };
        }
        if (sql.includes('SELECT deadline FROM study_goals')) {
          return { rows: [{ deadline: '2026-10-02' }], rowCount: 1 };
        }
        if (sql.includes('INSERT INTO quiz_attempts')) {
          return { rows: [{ id: 'attempt-id', score: 1, total: 1, completedAt: '2026-09-25T10:00:00.000Z' }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = { connect: async () => client } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/quizzes/${quizId}/attempts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ answers: [{ questionId, selectedIndex: 1 }] }),
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.attempt).toMatchObject({ score: 1, total: 1 });
    expect(result.feedback[0]).toMatchObject({ correct: true, explanation: expect.any(String) });
    const questionRead = statements.find(({ sql }) => sql.includes('FROM quiz_questions q JOIN quiz_sets qs'));
    expect(questionRead?.params).toEqual([quizId, profileId]);
    expect(questionRead?.sql).toContain('qs.owner_profile_id = $2');
    expect(statements.some(({ sql }) => sql.startsWith('UPDATE topics SET mastery'))).toBe(true);
    expect(statements.some(({ sql }) => sql.includes("UPDATE study_sessions SET scheduled_at"))).toBe(true);
    expect(statements.some(({ sql }) => sql.includes('INSERT INTO study_sessions'))).toBe(false);
    expect(statements.some(({ sql }) => sql.includes("'quiz_completed'"))).toBe(true);
  });

  it('returns a complete public material record without its private storage key after processing', async () => {
    const materialId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const pool = {
      query: async (sql: string) => sql.includes('FROM materials')
        ? { rows: [{ id: materialId, title: 'Cell notes', summary: 'A cell overview.', originalName: 'cells.pdf', contentType: 'application/pdf', storageKey: 'private/materials/key', sizeBytes: 123, status: 'ready', createdAt: '2026-09-25T10:00:00.000Z' }], rowCount: 1 }
        : { rows: [], rowCount: 0 },
    } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/materials/${materialId}/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({}),
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.material).toMatchObject({ id: materialId, title: 'Cell notes', summary: 'A cell overview.', status: 'ready' });
    expect(payload.material).not.toHaveProperty('storageKey');
  });

  it('does not abandon an existing running or paused focus block when starting another', async () => {
    const statements: string[] = [];
    const focusSession = { id: 'a69c7059-a13e-4e14-b801-b2699115091b', studySessionId: null, startedAt: '2026-09-25T10:00:00.000Z', plannedSeconds: 1500, focusedSeconds: 0, status: 'running' };
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
        if (sql.includes("SELECT id FROM focus_sessions WHERE owner_profile_id = $1 AND status IN ('running','paused')")) return { rows: [{ id: 'active-focus' }], rowCount: 1 };
        if (sql.includes('INSERT INTO focus_sessions')) return { rows: [focusSession], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = { connect: async () => client } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/focus-sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': '7c4ad68f-145d-43db-9959-9ef3e0f16bc7' },
      body: JSON.stringify({ plannedSeconds: 1500 }),
    });

    expect(response.status).toBe(409);
    expect(statements.some((sql) => sql.includes('INSERT INTO focus_sessions'))).toBe(false);
    expect(statements.some((sql) => sql.includes("SET status = 'abandoned'") && sql.includes("status IN ('running','paused')"))).toBe(false);
  });

  it('lists persisted plan steps without querying Calendar or study-session task state', async () => {
    const goalId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    let query = '';
    const pool = { query: async (sql: string) => {
      query = sql;
      return { rows: [{ id: 'step-1', planId: goalId, stepNumber: 1, title: 'Cell membrane', objective: 'Explain transport across a membrane.', estimatedMinutes: 25, status: 'not_started', instructions: null, completionCondition: null }], rowCount: 1 };
    } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request(`/api/goals/${goalId}/plan-steps`, { headers: { 'x-studynous-profile-id': profileId } });

    expect(response.status).toBe(200);
    expect((await response.json()).steps[0]).toMatchObject({ id: 'step-1', planId: goalId, status: 'not_started' });
    expect(query).toContain('study_plan_steps');
    expect(query).toContain('owner_profile_id');
    expect(query).not.toContain('is_manual_calendar_event = true');
  });

  it('persists only Plan Step status without changing the linked study session', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    let updateQuery = '';
    let updateValues: unknown[] = [];
    const pool = { query: async (sql: string, values: unknown[] = []) => {
      if (sql.startsWith('UPDATE study_plan_steps')) { updateQuery = sql; updateValues = values; return { rows: [{ id: 'step-1', status: 'in_progress' }], rowCount: 1 }; }
      return { rows: [], rowCount: 0 };
    } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/plan-steps/0e7f0b10-dc65-49ae-bcd8-d6545295f38b/status', {
      method: 'PATCH', headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ status: 'in_progress' }),
    });

    expect(response.status).toBe(200);
    expect(updateQuery).toContain('UPDATE study_plan_steps');
    expect(updateQuery).not.toContain('UPDATE study_sessions');
    expect(updateValues).toContain('in_progress');
  });

  it('stores generated execution guidance separately from the original plan objective', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const stepId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const originalObjective = 'Original planner objective and output';
    let writeSql = '';
    let writeValues: unknown[] = [];
    const pool = { query: async (sql: string, values: unknown[] = []) => {
      if (sql.includes('FROM study_plan_steps ps JOIN study_goals g') && sql.includes('goalObjective')) return { rows: [{ id: stepId, planId: 'a69c7059-a13e-4e14-b801-b2699115091b', sourceSessionId: 'd81ad10e-81e0-4d45-9b81-65f3c716d23c', stepNumber: 1, title: 'Review the key idea', objective: originalObjective, estimatedMinutes: 30, instructions: null, completionCondition: null, status: 'not_started', goalTitle: 'Biology', subject: 'Biology', goalObjective: 'Understand the topic', materialId: null, topicTitle: null, topicSummary: null }], rowCount: 1 };
      if (sql.startsWith('UPDATE study_plan_steps')) {
        writeSql = sql; writeValues = values;
        return { rows: [{ id: stepId, objective: originalObjective, executionObjective: values[1], instructions: JSON.parse(String(values[2])), completionCondition: values[3] }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    } } as unknown as Pool;
    const app = createApiApp({ pool, geminiApiKey: 'test-key', geminiGenerate: async () => JSON.stringify({ objective: 'Explain the idea in your own words.', instructions: ['Read the linked definition.', 'Name the main process.', 'Connect one cause to its effect.', 'Explain it aloud without notes.'], completionCondition: 'Explain the idea and one cause-effect link without looking.' }) });

    const response = await app.request(`/api/plan-steps/${stepId}/execution`, { method: 'POST', headers: { 'x-studynous-profile-id': profileId } });
    const { step } = await response.json();

    expect(response.status).toBe(200);
    expect(step).toMatchObject({ objective: originalObjective, executionObjective: 'Explain the idea in your own words.' });
    expect(writeSql).toContain('execution_objective = $2');
    expect(writeSql).not.toMatch(/SET\s+objective\s*=/i);
    expect(writeValues[1]).toBe('Explain the idea in your own words.');
  });

  it('rejects using a Plan Step from another session as chat context', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const selectedSessionId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const statements: string[] = [];
    const pool = { query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes('FROM study_sessions WHERE id')) return { rows: [{ id: selectedSessionId, title: 'Biology', goalId: null, topicId: null, materialId: null }], rowCount: 1 };
      if (sql.includes('FROM study_plan_steps ps JOIN study_goals')) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 0 };
    } } as unknown as Pool;
    const app = createApiApp({ pool });

    const response = await app.request('/api/ai/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ message: 'Help me with this step', mode: 'socratic', studySessionId: selectedSessionId, planStepId: '0e7f0b10-dc65-49ae-bcd8-d6545295f38b' }),
    });
    const payload = await response.json();

    expect(response.status).toBe(409);
    expect(payload.error.code).toBe('PLAN_STEP_SESSION_MISMATCH');
    expect(statements.find((sql) => sql.includes('FROM study_plan_steps ps JOIN study_goals'))).toContain('ps.source_session_id = $2');
    expect(statements.some((sql) => sql.includes('INSERT INTO chat_threads'))).toBe(false);
  });

  it('preserves the explicitly selected focus duration for a linked study task', async () => {
    const insertedValues: unknown[][] = [];
    const client = {
      query: async (sql: string, values: unknown[] = []) => {
        if (sql.includes('FROM study_sessions WHERE id')) return { rows: [{ id: 'session', status: 'in_progress', estimatedMinutes: 42 }], rowCount: 1 };
        if (sql.includes('INSERT INTO focus_sessions')) {
          insertedValues.push(values);
          return { rows: [{ id: 'focus', studySessionId: 'session', startedAt: '2026-09-25T10:00:00.000Z', plannedSeconds: values[4], focusedSeconds: 0, status: 'running' }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = { connect: async () => client } as unknown as Pool;
    const app = createApiApp({ pool });
    const response = await app.request('/api/focus-sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': '7c4ad68f-145d-43db-9959-9ef3e0f16bc7' },
      body: JSON.stringify({ studySessionId: 'a69c7059-a13e-4e14-b801-b2699115091b', plannedSeconds: 32 * 60 + 14 }),
    });

    expect(response.status).toBe(201);
    expect(insertedValues[0]?.[4]).toBe(32 * 60 + 14);
  });

  it('starts a still-planned study session when the student explicitly starts its focus timer', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const sessionId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const statements: string[] = [];
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
        if (sql.includes('SELECT id, status FROM study_sessions WHERE id')) return { rows: [{ id: sessionId, status: 'planned' }], rowCount: 1 };
        if (sql.includes("SELECT id FROM focus_sessions WHERE owner_profile_id = $1 AND status IN ('running','paused')")) return { rows: [], rowCount: 0 };
        if (sql.startsWith("UPDATE study_sessions SET status = 'in_progress'")) return { rows: [{ id: sessionId }], rowCount: 1 };
        if (sql.includes('INSERT INTO focus_sessions')) return { rows: [{ id: 'focus-id', studySessionId: sessionId, planStepId: null, plannedSeconds: 4200, focusedSeconds: 0, status: 'running' }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const app = createApiApp({ pool: { connect: async () => client } as unknown as Pool });

    const response = await app.request('/api/focus-sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ studySessionId: sessionId, plannedSeconds: 4200 }),
    });
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.focusSession).toMatchObject({ studySessionId: sessionId, plannedSeconds: 4200, status: 'running' });
    expect(statements.some((sql) => sql.startsWith("UPDATE study_sessions SET status = 'in_progress'"))).toBe(true);
  });

  it('attaches a Plan Step timer only to its step, not to a calendar or study session', async () => {
    const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
    const stepId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[] = []) => {
        calls.push({ sql, values });
        if (sql.includes('FROM study_plan_steps ps JOIN study_goals')) return { rows: [{ id: stepId, sourceSessionId: 'session-id', title: 'Review cell transport', estimatedMinutes: 30, status: 'in_progress' }], rowCount: 1 };
        if (sql.includes('INSERT INTO focus_sessions')) return { rows: [{ id: 'focus-id', studySessionId: null, planStepId: stepId, plannedSeconds: values[4], focusedSeconds: 0, status: 'running' }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const app = createApiApp({ pool: { connect: async () => client } as unknown as Pool });

    const response = await app.request('/api/focus-sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-studynous-profile-id': profileId },
      body: JSON.stringify({ planStepId: stepId, plannedSeconds: 30 * 60 }),
    });
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.focusSession).toMatchObject({ planStepId: stepId, planStepTitle: 'Review cell transport' });
    const insert = calls.find(({ sql }) => sql.includes('INSERT INTO focus_sessions'));
    expect(insert?.values[1]).toBeNull();
    expect(insert?.values[2]).toBe(stepId);
    expect(calls.some(({ sql }) => /INSERT INTO study_sessions|UPDATE study_sessions|INSERT INTO calendar/i.test(sql))).toBe(false);
  });
});
