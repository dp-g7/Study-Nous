import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createApiApp as createRawApiApp, type ApiOptions } from './app';
import { StudyNousApi, type Fetcher, type StudySessionRecord } from '../src/api';
import { studySessionDestination } from '../src/study-data';

const profileId = '7c4ad68f-145d-43db-9959-9ef3e0f16bc7';
const materialId = 'a69c7059-a13e-4e14-b801-b2699115091b';
const goalId = 'd81ad10e-81e0-4d45-9b81-65f3c716d23c';
const manualSessionId = '0e7f0b10-145d-43db-9959-9ef3e0f16bc7';
const planSessionId = '5644da60-50be-43de-9840-37fcd6e4052a';
const secondPlanSessionId = '7644da60-50be-43de-9840-37fcd6e4052a';
const quizId = '2c4ad68f-145d-43db-9959-9ef3e0f16bc7';
const deckId = '3c4ad68f-145d-43db-9959-9ef3e0f16bc7';
const row = (rows: any[] = []) => ({ rows, rowCount: rows.length });
function createApiApp(options: ApiOptions = {}) {
  return createRawApiApp({ ...options, resolveProfileId: options.resolveProfileId ?? (() => profileId) });
}

const analysis = {
  title: 'Cell Transport Notes', summary: 'Notes about cell membranes and osmosis.', extractedText: '',
  documentType: 'notes', language: 'en',
  topics: [{ title: 'Cell membrane', summary: 'How materials move across a cell membrane.', confidence: 0.96 }],
  sections: [], concepts: [{ name: 'Osmosis', explanation: 'Water moves across a selectively permeable membrane.', topic: 'Cell membrane', difficulty: 'basic', confidence: 0.94 }],
  exercises: [], uncertainties: [], overallConfidence: 0.94,
};

function makeWorkflow() {
  const statements: Array<{ sql: string; params?: unknown[] }> = [];
  const generatedRequests: Array<{ prompt: string; attachment?: { mimeType: string; bytes: Uint8Array } }> = [];
  let storedImage = new Uint8Array();
  const material = { id: materialId, title: 'Cell Transport Notes', originalName: 'cell-notes.png', contentType: 'image/png', sizeBytes: 3, summary: '', status: 'uploaded', createdAt: '2026-09-29T10:00:00.000Z', storageKey: 'materials/workflow-image' };
  const readyMaterial = { ...material, summary: analysis.summary, extractedText: '', analysis, status: 'ready' };
  const goal = { id: goalId, title: 'Cell Biology', subject: 'Biology', objective: 'Understand membrane transport.', deadline: '2026-10-02', minutesPerDay: 30, status: 'active' };
  const sessions = new Map<string, any>();
  const quizzes = new Map<string, any>();
  const decks = new Map<string, any>();
  const questions = new Map<string, any[]>();
  const cards = new Map<string, any[]>();
  let manualEventInsertCount = 0;
  let planSessionCount = 0;

  const clientQuery = async (sql: string, params: unknown[] = []) => {
    statements.push({ sql, params });
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return row();
    if (sql.startsWith('UPDATE materials SET title =')) {
      Object.assign(material, { title: analysis.title, summary: analysis.summary, sizeBytes: params[4], status: 'ready' });
      return row([{ id: materialId, title: analysis.title, originalName: material.originalName, contentType: 'image/png', sizeBytes: params[4], summary: analysis.summary, status: 'ready', createdAt: material.createdAt }]);
    }
    if (sql.startsWith('INSERT INTO study_goals')) return row([goal]);
    if (sql.startsWith('INSERT INTO goal_materials')) return row();
    if (sql.startsWith('INSERT INTO topics (owner_profile_id, goal_id, material_id, title, summary, mastery')) {
      return row([{ id: 'topic-plan', goalId, materialId, title: params[3], summary: params[4], mastery: 0.5, attempts: 0, nextReviewAt: null }]);
    }
    if (sql.startsWith('INSERT INTO study_sessions (owner_profile_id, goal_id')) {
      const sessionId = planSessionCount === 0 ? planSessionId : secondPlanSessionId;
      planSessionCount += 1;
      const session = { id: sessionId, goalId, topicId: params[2], materialId: params[3], kind: params[4], title: params[5], description: params[6], scheduledAt: `${params[7]}T12:00:00.000Z`, estimatedMinutes: params[8], status: 'planned', ownerProfileId: profileId };
      sessions.set(sessionId, session);
      return row([session]);
    }
    if (sql.startsWith('INSERT INTO study_plan_steps')) return row([{ id: `plan-step-${params[2]}`, title: params[3], estimatedMinutes: params[5] }]);
    if (sql.startsWith('SELECT id FROM topics WHERE owner_profile_id')) return row();
    if (sql.startsWith('INSERT INTO topics (owner_profile_id, goal_id, material_id, title, summary)')) return row([{ id: 'topic-generated-' + String(params[3]).replaceAll(' ', '-') }]);
    if (sql.startsWith('INSERT INTO quiz_sets')) {
      const quiz = { id: quizId, goalId: params[2], materialId: params[3], studySessionId: params[1], title: params[4], createdAt: '2026-09-29T10:05:00.000Z' };
      quizzes.set(quizId, quiz);
      questions.set(quizId, []);
      return row([quiz]);
    }
    if (sql.startsWith('INSERT INTO quiz_questions')) {
      const item = { id: 'question-' + String(params[7]), topicId: params[1], prompt: params[2], options: JSON.parse(String(params[3])), position: params[7] };
      questions.get(quizId)?.push(item);
      return row([item]);
    }
    if (sql.startsWith('INSERT INTO flashcard_decks')) {
      const deck = { id: deckId, goalId: params[2], materialId: params[3], studySessionId: params[1], title: params[4], createdAt: '2026-09-29T10:06:00.000Z' };
      decks.set(deckId, deck);
      cards.set(deckId, []);
      return row([deck]);
    }
    if (sql.startsWith('INSERT INTO flashcards')) {
      const item = { id: 'card-' + String(params[4]), topicId: params[1], front: params[2], back: params[3], position: params[4], dueAt: '2026-09-29T10:06:00.000Z' };
      cards.get(deckId)?.push(item);
      return row([item]);
    }
    if (sql.startsWith('INSERT INTO activity_events')) return row();
    return row();
  };

  const pool = {
    query: async (sql: string, params?: unknown[]) => {
      statements.push({ sql, params });
      if (sql.startsWith('INSERT INTO materials (owner_profile_id')) return row([material]);
      if (sql.startsWith('SELECT id, title, summary, original_name')) return row([material]);
      if (sql.includes('FROM materials WHERE id = ANY($1::uuid[])')) return row([readyMaterial]);
      if (sql.includes('FROM topics t WHERE t.owner_profile_id')) return row();
      if (sql.includes('FROM study_sessions WHERE id = $1')) return row(sessions.has(String(params?.[0])) ? [sessions.get(String(params?.[0]))] : []);
      if (sql.startsWith('INSERT INTO study_sessions (owner_profile_id, is_manual_calendar_event')) {
        manualEventInsertCount += 1;
        const event = { id: manualSessionId, goalId: null, topicId: null, materialId: null, ownerProfileId: profileId, isManualCalendarEvent: true, workType: params?.[1], calendarDate: params?.[2], calendarTime: params?.[3], kind: params?.[4], title: params?.[5], scheduledAt: params?.[6], estimatedMinutes: params?.[7], status: 'planned', description: '' };
        sessions.set(manualSessionId, event);
        return row([event]);
      }
      if (sql.includes('FROM study_sessions s WHERE')) return row([sessions.get(manualSessionId)].filter(Boolean));
      if (sql.includes('FROM study_goals WHERE deadline BETWEEN')) return row();
      if (sql.includes('FROM study_goals WHERE status = $1')) return row([goal]);
      if (sql.includes('FROM materials WHERE owner_profile_id IS NULL')) return row([readyMaterial]);
      if (sql.includes('scheduled_at >= now() - interval')) return row([...sessions.values()]);
      if (sql.includes('FROM topics t WHERE t.owner_profile_id')) return row();
      if (sql.includes('FROM flashcard_decks d LEFT JOIN')) return row([...decks.values()].map((deck) => ({ ...deck, cardCount: cards.get(deck.id)?.length ?? 0, dueCount: 0 })));
      if (sql.includes('FROM sound_preferences')) return row([{ soundName: 'Soft blue', volume: 34 }]);
      if (sql.includes('FROM quiz_sets WHERE')) return row(quizzes.has(String(params?.[0])) ? [quizzes.get(String(params?.[0]))] : []);
      if (sql.includes('FROM quiz_questions q JOIN quiz_sets qs')) return row(questions.get(String(params?.[0])) ?? []);
      if (sql.includes('FROM flashcard_decks WHERE')) return row(decks.has(String(params?.[0])) ? [decks.get(String(params?.[0]))] : []);
      if (sql.includes('FROM flashcards f JOIN flashcard_decks d ON d.id = f.deck_id WHERE f.deck_id')) return row(cards.get(String(params?.[0])) ?? []);
      return row();
    },
    connect: async () => ({ query: clientQuery, release: () => undefined }),
  } as unknown as Pool;

  const geminiGenerate = async (request: { prompt: string; attachment?: { mimeType: string; bytes: Uint8Array } }) => {
    generatedRequests.push(request);
    if (request.prompt.includes('Analyze this student material')) return JSON.stringify(analysis);
    if (request.prompt.includes('Create a concise structured topic map')) return JSON.stringify({ topics: [{ title: 'Cell membrane', summary: 'How substances cross a cell membrane.', difficulty: 'introductory' }] });
    if (request.prompt.includes('multiple-choice checkpoint questions')) return JSON.stringify({ title: 'Cell Transport Quiz', status: 'ready', message: '', questions: [{ prompt: 'What moves during osmosis?', options: ['Water', 'Glucose', 'Protein', 'Oxygen'], correctIndex: 0, hint: 'Think about the solvent.', explanation: 'Osmosis is water movement.', optionExplanations: ['Water is the solvent that moves during osmosis.', 'Glucose is a dissolved solute, not the solvent.', 'Protein is not the substance that defines osmosis.', 'Oxygen is a gas and does not define osmosis.'], topic: 'Osmosis', difficulty: 'basic' }] });
    if (request.prompt.includes('Private answer key for hint-writing only')) return JSON.stringify({ hint: 'With osmosis, distinguish the solvent from dissolved particles by asking which one crosses the membrane during this process.' });
    if (request.prompt.includes('active-recall flashcards')) return JSON.stringify({ title: 'Cell Transport Cards', status: 'ready', message: '', cards: [{ front: 'What is osmosis?', back: 'Water moving across a selectively permeable membrane.', topic: 'Osmosis', type: 'definition', difficulty: 'basic' }] });
    throw new Error('Unexpected AI generation request.');
  };
  const app = createApiApp({ pool, geminiGenerate, now: () => new Date('2026-09-29T10:00:00.000Z'), createMaterialUpload: async () => ({ key: material.storageKey, url: 'https://uploads.test/materials/workflow-image' }), loadStoredMaterial: async () => ({ bytes: storedImage, contentType: 'image/png', sizeBytes: storedImage.byteLength }) });
  const fetcher: Fetcher = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.origin === 'https://uploads.test' && init.method === 'PUT') {
      storedImage = new Uint8Array(await (init.body as File).arrayBuffer());
      return new Response(null, { status: 200 });
    }
    return app.request(url.pathname + url.search, init);
  };
  const api = new StudyNousApi('https://api.test', fetcher, {});
  return { api, statements, generatedRequests, sessions, quizzes, decks, manualEventInsertCount: () => manualEventInsertCount, planSessionCount: () => planSessionCount };
}

describe('StudyNous core workflow', () => {
  it('analyzes an uploaded image and creates an adaptive multi-step study route only after goal submission', async () => {
    const workflow = makeWorkflow();
    const uploaded = await workflow.api.uploadMaterial(new File([new Uint8Array([7, 14, 21])], 'cell-notes.png', { type: 'image/png' }));
    expect(uploaded.material.status).toBe('ready');
    expect(uploaded.topics).toHaveLength(1);
    expect(workflow.planSessionCount()).toBe(0);
    expect(workflow.statements.some((entry) => entry.sql.includes('INSERT INTO study_sessions'))).toBe(false);
    expect((await workflow.api.get<{ sessions: unknown[] }>('/api/bootstrap')).sessions).toHaveLength(0);
    expect(workflow.generatedRequests[0].attachment).toMatchObject({ mimeType: 'image/png' });
    expect(Array.from(workflow.generatedRequests[0].attachment!.bytes)).toEqual([7, 14, 21]);
    expect(workflow.statements.find((entry) => entry.sql.startsWith('INSERT INTO materials (owner_profile_id'))?.params?.[0]).toBe(profileId);

    const plan = await workflow.api.post<{ goal: { id: string }; sessions: Array<{ id: string; ownerProfileId: string; title: string; kind: StudySessionRecord['kind']; estimatedMinutes: number; topicId: string | null; description: string }> }>('/api/goals', {
      title: 'Cell Biology', subject: 'Biology', objective: 'Understand membrane transport.', deadline: '2026-10-02', minutesPerDay: 30, materialIds: [materialId],
    });
    expect(plan.goal.id).toBe(goalId);
    expect(plan.sessions).toHaveLength(2);
    expect(plan.sessions[0]).toMatchObject({ title: 'Learn: Cell membrane', kind: 'learn', estimatedMinutes: 15, topicId: 'topic-plan' });
    expect(plan.sessions[1]).toMatchObject({ title: 'Review: Cell membrane', kind: 'review', estimatedMinutes: 15, topicId: 'topic-plan' });
    expect(plan.sessions[0].description).toContain('Read your notes on Cell membrane');
    expect(plan.sessions[1].description).toContain('flashcards');
    expect(studySessionDestination(plan.sessions[0])).toBe('session');
    expect(studySessionDestination(plan.sessions[1])).toBe('cards');
    expect(plan.sessions.every((session) => session.ownerProfileId === profileId)).toBe(true);
    expect(workflow.planSessionCount()).toBe(2);

    const plannedSessionsBeforeManualEvent = workflow.planSessionCount();
    const aiRequestsBeforeManualEvent = workflow.generatedRequests.length;
    const event = await workflow.api.post<any>('/api/calendar/events', { topic: 'Osmosis', date: '2026-10-04', time: '14:30', scheduledAt: '2026-10-04T11:30:00.000Z', timeZone: 'Europe/Athens', durationMinutes: 45, type: 'quiz' });
    expect(event.session).toMatchObject({ id: manualSessionId, ownerProfileId: profileId, isManualCalendarEvent: true, calendarDate: '2026-10-04', calendarTime: '14:30', estimatedMinutes: 45 });
    expect(workflow.manualEventInsertCount()).toBe(1);
    expect(workflow.planSessionCount()).toBe(plannedSessionsBeforeManualEvent);
    expect(workflow.generatedRequests).toHaveLength(aiRequestsBeforeManualEvent);

    const refreshed = await workflow.api.get<any>('/api/calendar?start=2026-10-04&end=2026-10-04');
    expect(refreshed.sessions).toHaveLength(1);
    expect(refreshed.sessions[0]).toMatchObject({ id: manualSessionId, source: 'manual' });
    expect(studySessionDestination(event.session)).toBe('quiz');
    const bootstrap = await workflow.api.get<any>('/api/bootstrap');
    expect(bootstrap.sessions.some((session: any) => session.id === manualSessionId)).toBe(true);

    const generatedQuiz = await workflow.api.post<any>('/api/ai/quizzes', { topic: 'Osmosis', count: 1, materialIds: [materialId], studySessionId: manualSessionId });
    expect(generatedQuiz.quiz).toMatchObject({ id: quizId, materialId, studySessionId: manualSessionId });
    expect(generatedQuiz.questions).toHaveLength(1);
    expect(workflow.statements.find((entry) => entry.sql.startsWith('INSERT INTO quiz_sets'))?.params?.[0]).toBe(profileId);
    expect(workflow.statements.find((entry) => entry.sql.startsWith('INSERT INTO quiz_sets'))?.params?.[1]).toBe(manualSessionId);
    const reloadedQuiz = await workflow.api.get<any>('/api/quizzes/' + quizId);
    expect(reloadedQuiz.quiz).toMatchObject({ id: quizId, materialId, studySessionId: manualSessionId });
    expect(reloadedQuiz.questions[0].prompt).toContain('osmosis');

    const generatedCards = await workflow.api.post<any>('/api/ai/flashcards', { topic: 'Osmosis', count: 1, materialIds: [materialId], studySessionId: manualSessionId });
    expect(generatedCards.deck).toMatchObject({ id: deckId, materialId, studySessionId: manualSessionId });
    expect(generatedCards.cards).toHaveLength(1);
    expect(workflow.statements.find((entry) => entry.sql.startsWith('INSERT INTO flashcard_decks'))?.params?.[0]).toBe(profileId);
    expect(workflow.statements.find((entry) => entry.sql.startsWith('INSERT INTO flashcard_decks'))?.params?.[1]).toBe(manualSessionId);
    const reloadedCards = await workflow.api.get<any>('/api/decks/' + deckId);
    expect(reloadedCards.deck).toMatchObject({ id: deckId, materialId, studySessionId: manualSessionId });
    expect(reloadedCards.cards[0].front).toBe('What is osmosis?');
  });
});
