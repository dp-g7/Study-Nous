const tokenKey = 'studynous:demo-session';
const deployedApiUrl = 'https://br-small-poetry-b1oqa26z-api.compute.c-5.eu-central-1.aws.neon.tech';

export class ApiClientError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export type TokenStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export class StudyNousApi {
  constructor(
    private readonly baseUrl: string,
    private readonly storage: TokenStorage,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  get hasSession() {
    return Boolean(this.storage.getItem(tokenKey));
  }

  clearSession() {
    this.storage.removeItem(tokenKey);
  }

  async authenticate(passcode: string) {
    const response = await this.fetcher(`${this.baseUrl}/access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const result = await this.readResponse<{ token: string }>(response, false);
    this.storage.setItem(tokenKey, result.token);
  }

  get<T>(path: string) {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: 'POST', body: JSON.stringify(body) });
  }

  put<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  }

  patch<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  }

  delete<T = void>(path: string) {
    return this.request<T>(path, { method: 'DELETE' });
  }

  async uploadMaterial(file: File) {
    const contentType = file.type || this.mimeFromName(file.name);
    const created = await this.post<{ material: { id: string }; uploadUrl: string }>('/api/materials/upload-url', {
      name: file.name,
      contentType,
      sizeBytes: file.size,
    });
    const uploaded = await this.fetcher(created.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: file,
    });
    if (!uploaded.ok) throw new ApiClientError('MATERIAL_UPLOAD_FAILED', 'The material could not be stored. Please try again.', uploaded.status);
    return this.post<{ material: MaterialRecord; topics: TopicRecord[]; processingRequired?: boolean }>(`/api/materials/${created.material.id}/complete`, {});
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const token = this.storage.getItem(tokenKey);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await this.fetcher(`${this.baseUrl}${path}`, { ...init, headers });
    return this.readResponse<T>(response, true);
  }

  private async readResponse<T>(response: Response, clearExpired: boolean): Promise<T> {
    if (response.status === 204) return undefined as T;
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiClientError('INVALID_SERVER_RESPONSE', 'StudyNous received an unreadable response from its API.', response.status);
    }
    if (!response.ok) {
      if (clearExpired && response.status === 401) {
        this.clearSession();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('studynous:session-expired'));
      }
      const error = (payload as { error?: { code?: string; message?: string } })?.error;
      throw new ApiClientError(error?.code ?? 'REQUEST_FAILED', error?.message ?? 'The request could not be completed.', response.status);
    }
    return payload as T;
  }

  private mimeFromName(name: string) {
    const extension = name.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      txt: 'text/plain',
      md: 'text/markdown',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };
    return mimeTypes[extension ?? ''] ?? 'application/octet-stream';
  }
}

export type MaterialRecord = {
  id: string;
  title: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  summary: string;
  status: 'uploaded' | 'processing' | 'ready' | 'failed';
  createdAt: string;
};

export type TopicRecord = {
  id: string;
  goalId?: string | null;
  materialId?: string | null;
  title: string;
  summary: string;
  mastery: number;
  attempts: number;
  nextReviewAt?: string | null;
};

export type StudySessionRecord = {
  id: string;
  goalId?: string | null;
  topicId?: string | null;
  materialId?: string | null;
  kind: 'learn' | 'practice' | 'review' | 'focus';
  title: string;
  description: string;
  scheduledAt: string;
  estimatedMinutes: number;
  status: 'planned' | 'in_progress' | 'completed' | 'missed' | 'cancelled';
  completedAt?: string | null;
};

export type StudyGoalRecord = {
  id: string;
  title: string;
  subject: string;
  objective: string;
  deadline: string;
  minutesPerDay: number;
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
};

export type AppBootstrap = {
  goals: StudyGoalRecord[];
  materials: MaterialRecord[];
  sessions: StudySessionRecord[];
  topics: TopicRecord[];
  decks: Array<{ id: string; title: string; createdAt: string; cardCount: number; dueCount: number }>;
  sound: { soundName: string; volume: number };
};

const baseUrl = import.meta.env.VITE_STUDYNOUS_API_URL?.replace(/\/$/, '') || deployedApiUrl;
const nonBrowserTokenStore = new Map<string, string>();
const tokenStorage: TokenStorage = typeof window === 'undefined'
  ? {
      getItem: (key) => nonBrowserTokenStore.get(key) ?? null,
      setItem: (key, value) => { nonBrowserTokenStore.set(key, value); },
      removeItem: (key) => { nonBrowserTokenStore.delete(key); },
    }
  : window.sessionStorage;
export const api = new StudyNousApi(baseUrl, tokenStorage);
