import { getManagedAuthToken } from './auth';
import { cleanUiTextTree } from './ui-text';

const deployedApiUrl = 'https://br-small-poetry-b1oqa26z-api.compute.c-5.eu-central-1.aws.neon.tech';

export class ApiClientError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
export type ApiFunctionUrls = Partial<Record<'materials' | 'planner' | 'coach' | 'quiz' | 'flashcards' | 'calendar', string>>;

export class StudyNousApi {
  private readonly functionUrls: ApiFunctionUrls;

  constructor(
    private readonly baseUrl: string,
    private readonly fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
    functionUrls: ApiFunctionUrls = {},
    private readonly authTokenProvider?: () => Promise<string | null>,
  ) {
    this.functionUrls = functionUrls;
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

  delete<T = void>(path: string, body?: unknown) {
    return this.request<T>(path, { method: 'DELETE', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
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
    if (this.authTokenProvider) {
      const token = await this.authTokenProvider();
      if (!token) {
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('studynous:auth-required'));
        throw new ApiClientError('AUTH_REQUIRED', 'Sign in to continue.', 401);
      }
      headers.set('Authorization', `Bearer ${token}`);
    }
    const featureUrl = this.functionUrlFor(path)?.replace(/\/$/, '');
    const response = await this.fetcher(`${featureUrl ?? this.baseUrl}${path}`, { ...init, headers });
    if (featureUrl && featureUrl !== this.baseUrl) {
      try {
        return await this.readResponse<T>(response);
      } catch (cause) {
        if (!(cause instanceof ApiClientError) || cause.status !== 404 || !['ROUTE_NOT_FOUND', 'INVALID_SERVER_RESPONSE'].includes(cause.code)) throw cause;
        const fallbackUrls = [this.deployedFunctionUrlFor(path), this.baseUrl, ...Object.values(this.functionUrls)]
          .filter((url): url is string => !!url && url !== featureUrl)
          .map((url) => url.replace(/\/$/, ''))
          .filter((url, index, urls) => urls.indexOf(url) === index);
        let lastRouteError: ApiClientError = cause;
        for (const fallbackUrl of fallbackUrls) {
          try {
            return await this.readResponse<T>(await this.fetcher(`${fallbackUrl}${path}`, { ...init, headers }));
          } catch (fallbackError) {
            if (!(fallbackError instanceof ApiClientError) || fallbackError.status !== 404 || !['ROUTE_NOT_FOUND', 'INVALID_SERVER_RESPONSE'].includes(fallbackError.code)) throw fallbackError;
            lastRouteError = fallbackError;
          }
        }
        throw lastRouteError;
      }
    }
    return this.readResponse<T>(response);
  }

  private functionUrlFor(path: string) {
    const slug = this.functionSlugFor(path);
    return slug ? this.functionUrls[slug] : undefined;
  }

  private functionSlugFor(path: string): keyof ApiFunctionUrls | undefined {
    // Feature route selection must ignore search/hash fragments. Several app reads
    // (chat history and calendar) pass query parameters in `path`.
    const pathname = path.split(/[?#]/, 1)[0];
    const matches = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
    if (matches('/api/materials')) return 'materials';
    if (matches('/api/goals') || matches('/api/study-sessions') || matches('/api/plan-steps') || matches('/api/focus-sessions')) return 'planner';
    if (matches('/api/ai/flashcards') || matches('/api/decks') || matches('/api/flashcards')) return 'flashcards';
    if (matches('/api/ai/quizzes') || matches('/api/quizzes')) return 'quiz';
    if (matches('/api/calendar')) return 'calendar';
    if (matches('/api/ai') || matches('/api/chat/threads')) return 'coach';
    return undefined;
  }

  private deployedFunctionUrlFor(path: string) {
    const slug = this.functionSlugFor(path);
    return slug ? this.baseUrl.replace('-api.', `-${slug}.`) : undefined;
  }

  private async readResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    let payload: unknown;
    try {
      payload = cleanUiTextTree(await response.json());
    } catch {
      throw new ApiClientError('INVALID_SERVER_RESPONSE', 'StudyNous received an unreadable response from its API.', response.status);
    }
    if (!response.ok) {
      const error = (payload as { error?: { code?: string; message?: string } })?.error;
      if (error?.code === 'AUTH_REQUIRED' && typeof window !== 'undefined') window.dispatchEvent(new Event('studynous:auth-required'));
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
  planStepId?: string | null;
  planStepTitle?: string | null;
  planStepEstimatedMinutes?: number | null;
  kind: 'learn' | 'practice' | 'review' | 'focus';
  workType?: 'review' | 'practice' | 'quiz' | 'flashcards' | 'teach_me' | 'general_study' | null;
  isManualCalendarEvent?: boolean;
  calendarDate?: string | null;
  calendarTime?: string | null;
  ownerProfileId?: string | null;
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
  deadline: string | null;
  minutesPerDay: number;
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
};

export type PlanStepExecution = {
  objective: string;
  instructions: string[];
  completionCondition: string;
};

export type PlanStepRecord = {
  id: string;
  planId: string;
  sourceSessionId: string;
  stepNumber: number;
  title: string;
  objective: string;
  executionObjective?: string | null;
  estimatedMinutes: number;
  instructions: string[] | null;
  completionCondition: string | null;
  status: 'not_started' | 'in_progress' | 'completed';
  requiredMaterials: Array<{ id: string; title: string }>;
};

export type FocusSessionRecord = {
  id: string;
  studySessionId?: string | null;
  planStepId?: string | null;
  planStepTitle?: string | null;
  startedAt?: string;
  plannedSeconds: number;
  focusedSeconds: number;
  status: 'running' | 'paused' | 'completed' | 'abandoned';
};

export type AppBootstrap = {
  goals: StudyGoalRecord[];
  materials: MaterialRecord[];
  sessions: StudySessionRecord[];
  topics: TopicRecord[];
  decks: Array<{ id: string; title: string; createdAt: string; cardCount: number; dueCount: number; studySessionId?: string | null }>;
  sound: { soundName: string; volume: number };
};

const baseUrl = import.meta.env.VITE_STUDYNOUS_API_URL?.replace(/\/$/, '') || deployedApiUrl;
export const api = new StudyNousApi(baseUrl, undefined, {
  materials: import.meta.env.VITE_STUDYNOUS_MATERIALS_URL || deployedApiUrl.replace('-api.', '-materials.'),
  planner: import.meta.env.VITE_STUDYNOUS_PLANNER_URL || deployedApiUrl.replace('-api.', '-planner.'),
  coach: import.meta.env.VITE_STUDYNOUS_COACH_URL || deployedApiUrl.replace('-api.', '-coach.'),
  quiz: import.meta.env.VITE_STUDYNOUS_QUIZ_URL || deployedApiUrl.replace('-api.', '-quiz.'),
  flashcards: import.meta.env.VITE_STUDYNOUS_FLASHCARDS_URL || deployedApiUrl.replace('-api.', '-flashcards.'),
  calendar: import.meta.env.VITE_STUDYNOUS_CALENDAR_URL || deployedApiUrl.replace('-api.', '-calendar.'),
}, getManagedAuthToken);
