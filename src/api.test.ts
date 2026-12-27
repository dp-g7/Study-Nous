import { describe, expect, it, vi } from 'vitest';
import { StudyNousApi, type Fetcher } from './api';

describe('StudyNous API client', () => {
  it('calls the default browser fetch with the global receiver', async () => {
    const receivers: unknown[] = [];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(function (this: unknown) {
      receivers.push(this);
      return Promise.resolve(Response.json({ ok: true }));
    });

    try {
      const client = new StudyNousApi('https://api.test');
      expect(await client.get('/api/bootstrap')).toEqual({ ok: true });
      expect(receivers).toHaveLength(1);
      expect(receivers[0]).toBe(globalThis);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('cleans malformed glyphs from API text before it reaches screens', async () => {
    const damagedTitle = `Building your quiz${String.fromCodePoint(0x03b2, 0x20ac, 0x2026)}`;
    const fetcher: Fetcher = async () => Response.json({ quiz: { title: damagedTitle } });
    const client = new StudyNousApi('https://api.test', fetcher);

    expect(await client.get('/api/bootstrap')).toEqual({ quiz: { title: 'Building your quiz...' } });
  });

  it('sends app requests directly without an Authorization header', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ ok: true }));
    const fetcher: Fetcher = fetchMock;
    const client = new StudyNousApi('https://api.test', fetcher);
    const result = await client.get('/api/bootstrap');

    expect(result).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/bootstrap');
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
  });

  it('sends a confirmation body on authenticated DELETE requests', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ dataDeleted: true }));
    const client = new StudyNousApi('https://api.test', fetchMock, {}, async () => 'verified-token');

    await client.delete('/api/account/data', { confirmation: 'DELETE MY STUDY DATA' });

    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE');
    expect(fetchMock.mock.calls[0][1]?.body).toBe(JSON.stringify({ confirmation: 'DELETE MY STUDY DATA' }));
  });

  it('attaches the verified account bearer token to API requests', async () => {
    const token = 'signed-in-account-token';
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ ok: true }));
    const client = new StudyNousApi('https://api.test', fetchMock, {}, async () => token);

    await client.get('/api/calendar');

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(headers.has('X-StudyNous-Profile-ID')).toBe(false);
  });

  it('routes each feature to its dedicated Neon Function', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => Response.json({ ok: true }));
    const client = new StudyNousApi('https://api.test', fetchMock, {
      materials: 'https://materials.test/',
      planner: 'https://planner.test/',
      coach: 'https://coach.test/',
      quiz: 'https://quiz.test/',
      flashcards: 'https://flashcards.test/',
      calendar: 'https://calendar.test/',
    });

    await client.post('/api/materials/upload-url', {});
    await client.post('/api/goals', {});
    await client.get('/api/plan-steps/step-1/execution');
    await client.post('/api/ai/chat', {});
    await client.post('/api/ai/quizzes', {});
    await client.post('/api/ai/flashcards', {});
    await client.get('/api/calendar');
    await client.get('/api/bootstrap');

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://materials.test/api/materials/upload-url',
      'https://planner.test/api/goals',
      'https://planner.test/api/plan-steps/step-1/execution',
      'https://coach.test/api/ai/chat',
      'https://quiz.test/api/ai/quizzes',
      'https://flashcards.test/api/ai/flashcards',
      'https://calendar.test/api/calendar',
      'https://api.test/api/bootstrap',
    ]);
  });

  it('routes feature requests with query parameters to the matching Neon Function', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => Response.json({ ok: true }));
    const client = new StudyNousApi('https://api.test', fetchMock, {
      coach: 'https://coach.test',
      calendar: 'https://calendar.test',
      planner: 'https://planner.test',
    });

    await client.get('/api/chat/threads?studySessionId=session-1');
    await client.get('/api/calendar?start=2026-10-01&end=2026-10-31');
    await client.get('/api/focus-sessions/active');

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://coach.test/api/chat/threads?studySessionId=session-1',
      'https://calendar.test/api/calendar?start=2026-10-01&end=2026-10-31',
      'https://planner.test/api/focus-sessions/active',
    ]);
  });

  it('retries through the general API only when a feature Function lacks that route', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => String(input).startsWith('https://calendar.test/')
      ? Response.json({ error: { code: 'ROUTE_NOT_FOUND', message: 'This route is not available on this StudyNous service.' } }, { status: 404 })
      : Response.json({ sessions: [], goals: [] }));
    const client = new StudyNousApi('https://api.test', fetchMock, { calendar: 'https://calendar.test' });

    expect(await client.get('/api/calendar')).toEqual({ sessions: [], goals: [] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://calendar.test/api/calendar',
      'https://api.test/api/calendar',
    ]);
  });

  it('recovers from a wrong feature URL by deriving the matching Neon Function URL', async () => {
    const apiUrl = 'https://branch-api.compute.eu.neon.tech';
    const calendarUrl = 'https://branch-calendar.compute.eu.neon.tech';
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => String(input).startsWith('https://stale-api.compute.eu.neon.tech/')
      ? Response.json({ error: { code: 'ROUTE_NOT_FOUND', message: 'Route unavailable.' } }, { status: 404 })
      : Response.json({ sessions: [], goals: [] }));
    const client = new StudyNousApi(apiUrl, fetchMock, { calendar: 'https://stale-api.compute.eu.neon.tech' });

    expect(await client.get('/api/calendar')).toEqual({ sessions: [], goals: [] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://stale-api.compute.eu.neon.tech/api/calendar',
      `${calendarUrl}/api/calendar`,
    ]);
  });

  it('recovers from a feature endpoint that returns a non-JSON 404 page', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => String(input).startsWith('https://stale-calendar.test/')
      ? new Response('<html>not found</html>', { status: 404, headers: { 'content-type': 'text/html' } })
      : Response.json({ sessions: [], goals: [] }));
    const client = new StudyNousApi('https://api.test', fetchMock, { calendar: 'https://stale-calendar.test' });

    expect(await client.get('/api/calendar')).toEqual({ sessions: [], goals: [] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://stale-calendar.test/api/calendar',
      'https://api.test/api/calendar',
    ]);
  });

  it('recovers when a feature URL is mapped to the wrong Function but another configured Function has the route', async () => {
    const urls = {
      calendar: 'https://stale-calendar.compute.eu.neon.tech',
      planner: 'https://live-calendar.compute.eu.neon.tech',
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('https://live-calendar.compute.eu.neon.tech/')) return Response.json({ sessions: [], goals: [] });
      return Response.json({ error: { code: 'ROUTE_NOT_FOUND', message: 'This route is not available on this StudyNous service.' } }, { status: 404 });
    });
    const client = new StudyNousApi('https://stale-api.compute.eu.neon.tech', fetchMock, urls);

    expect(await client.get('/api/calendar')).toEqual({ sessions: [], goals: [] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://stale-calendar.compute.eu.neon.tech/api/calendar',
      'https://stale-api.compute.eu.neon.tech/api/calendar',
      'https://live-calendar.compute.eu.neon.tech/api/calendar',
    ]);
  });

  it('does not hide a real not-found response while trying alternate services', async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: { code: 'RESOURCE_NOT_FOUND', message: 'Calendar entry not found.' } }, { status: 404 }));
    const client = new StudyNousApi('https://api.test', fetchMock, { calendar: 'https://calendar.test' });

    await expect(client.get('/api/calendar/missing')).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND', status: 404 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
