import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createApiApp, getStudyMaterialContext } from './app';

describe('Neon API entry and shared demo gate', () => {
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

    const context = await getStudyMaterialContext(pool, ['d81ad10e-81e0-4d45-9b81-65f3c716d23c'], '0e7f0b10-dc65-49ae-bcd8-d6545295f38b');

    expect(context.materialIds).toEqual([linkedMaterial.id]);
    expect(context.text).toContain('Newton\'s laws.');
    expect(queries[0]).toContain('goal_materials');
  });

  it('leaves the health route public but reports no private configuration', async () => {
    const app = createApiApp({ demoPasscode: undefined });
    const response = await app.request('/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, service: 'studynous-api' });
  });

  it('rejects protected app routes without the shared passcode session', async () => {
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026' });
    const response = await app.request('/api/bootstrap');

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: 'DEMO_ACCESS_REQUIRED' } });
  });

  it('exchanges the passcode for a bearer session and then requires the database', async () => {
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026' });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const access = await accessResponse.json();
    expect(accessResponse.status).toBe(200);
    expect(access.token).toEqual(expect.any(String));

    const protectedResponse = await app.request('/api/bootstrap', {
      headers: { authorization: `Bearer ${access.token}` },
    });
    expect(protectedResponse.status).toBe(503);
    expect(await protectedResponse.json()).toMatchObject({ error: { code: 'DATABASE_UNAVAILABLE' } });
  });

  it('rejects an incorrect passcode without returning a bearer token', async () => {
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026' });
    const response = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'wrong' }),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_DEMO_PASSCODE' } });
  });

  it('loads a saved chat thread and its messages in chronological order', async () => {
    const threadId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const messages = [
      { id: 'm1', role: 'user', content: 'What is osmosis?', createdAt: '2026-09-25T10:00:00.000Z' },
      { id: 'm2', role: 'assistant', content: 'Let’s reason from water movement.', createdAt: '2026-09-25T10:00:01.000Z' },
    ];
    const pool = {
      query: async (sql: string) => sql.includes('FROM chat_threads')
        ? { rows: [{ id: threadId, mode: 'socratic', title: 'Osmosis' }], rowCount: 1 }
        : { rows: messages, rowCount: messages.length },
    } as unknown as Pool;
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026', pool });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const { token } = await accessResponse.json();

    const response = await app.request(`/api/chat/threads/${threadId}`, {
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ thread: { id: threadId, mode: 'socratic', title: 'Osmosis' }, messages });
  });

  it('returns a hint for a question without exposing its answer key', async () => {
    const quizId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const questionId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const pool = { query: async () => ({ rows: [{ hint: 'Think about the direction water moves.' }], rowCount: 1 }) } as unknown as Pool;
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026', pool });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const { token } = await accessResponse.json();

    const response = await app.request(`/api/quizzes/${quizId}/questions/${questionId}/hint`, {
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hint: 'Think about the direction water moves.' });
  });

  it('grades quiz answers on the server and feeds the result into mastery and activity', async () => {
    const quizId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
    const questionId = '5644da60-50be-43de-9840-37fcd6e4052a';
    const topicId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const goalId = '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';
    const statements: string[] = [];
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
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
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026', pool });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const { token } = await accessResponse.json();

    const response = await app.request(`/api/quizzes/${quizId}/attempts`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ answers: [{ questionId, selectedIndex: 1 }] }),
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.attempt).toMatchObject({ score: 1, total: 1 });
    expect(result.feedback[0]).toMatchObject({ correct: true, explanation: expect.any(String) });
    expect(statements.some((sql) => sql.startsWith('UPDATE topics SET mastery'))).toBe(true);
    expect(statements.some((sql) => sql.includes("UPDATE study_sessions SET status = 'cancelled'"))).toBe(true);
    expect(statements.some((sql) => sql.includes('INSERT INTO study_sessions'))).toBe(true);
    expect(statements.some((sql) => sql.includes("'quiz_completed'"))).toBe(true);
  });

  it('returns a complete public material record without its private storage key after processing', async () => {
    const materialId = 'a69c7059-a13e-4e14-b801-b2699115091b';
    const pool = {
      query: async (sql: string) => sql.includes('FROM materials')
        ? { rows: [{ id: materialId, title: 'Cell notes', summary: 'A cell overview.', originalName: 'cells.pdf', contentType: 'application/pdf', storageKey: 'private/materials/key', sizeBytes: 123, status: 'ready', createdAt: '2026-09-25T10:00:00.000Z' }], rowCount: 1 }
        : { rows: [], rowCount: 0 },
    } as unknown as Pool;
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026', pool });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const { token } = await accessResponse.json();

    const response = await app.request(`/api/materials/${materialId}/complete`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.material).toMatchObject({ id: materialId, title: 'Cell notes', summary: 'A cell overview.', status: 'ready' });
    expect(payload.material).not.toHaveProperty('storageKey');
  });

  it('closes an existing running or paused focus block before starting another', async () => {
    const statements: string[] = [];
    const focusSession = { id: 'a69c7059-a13e-4e14-b801-b2699115091b', studySessionId: null, startedAt: '2026-09-25T10:00:00.000Z', plannedSeconds: 1500, focusedSeconds: 0, status: 'running' };
    const client = {
      query: async (sql: string) => {
        statements.push(sql);
        if (sql.includes('INSERT INTO focus_sessions')) return { rows: [focusSession], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    };
    const pool = { connect: async () => client } as unknown as Pool;
    const app = createApiApp({ demoPasscode: 'demo-passphrase-2026', pool });
    const accessResponse = await app.request('/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: 'demo-passphrase-2026' }),
    });
    const { token } = await accessResponse.json();

    const response = await app.request('/api/focus-sessions', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ plannedSeconds: 1500 }),
    });

    expect(response.status).toBe(201);
    expect(statements.some((sql) => sql.includes("SET status = 'abandoned'") && sql.includes("status IN ('running','paused')"))).toBe(true);
  });
});
