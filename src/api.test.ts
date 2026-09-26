import { describe, expect, it, vi } from 'vitest';
import { ApiClientError, StudyNousApi, type Fetcher, type TokenStorage } from './api';

function memoryStorage(): TokenStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
}

describe('StudyNous API client', () => {
  it('exchanges the shared passcode for a session token without storing the passcode', async () => {
    const storage = memoryStorage();
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ token: 'signed-demo-token' }));
    const fetcher: Fetcher = fetchMock;
    const client = new StudyNousApi('https://api.test', storage, fetcher);
    await client.authenticate('demo-secret');

    expect(storage.getItem('studynous:demo-session')).toBe('signed-demo-token');
    expect(storage.getItem('demo-secret')).toBeNull();
    expect(fetchMock.mock.calls[0][1]?.body).toBe(JSON.stringify({ passcode: 'demo-secret' }));
  });

  it('sends authenticated API requests and clears expired sessions', async () => {
    const storage = memoryStorage();
    storage.setItem('studynous:demo-session', 'expired-token');
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ error: { code: 'DEMO_ACCESS_REQUIRED', message: 'expired' } }, { status: 401 }));
    const fetcher: Fetcher = fetchMock;
    const client = new StudyNousApi('https://api.test', storage, fetcher);

    await expect(client.get('/api/bootstrap')).rejects.toBeInstanceOf(ApiClientError);
    expect((fetchMock.mock.calls[0][1]?.headers as Headers).get('Authorization')).toBe('Bearer expired-token');
    expect(storage.getItem('studynous:demo-session')).toBeNull();
  });
});
