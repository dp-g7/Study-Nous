import type { MaterialRecord, StudySessionRecord, TopicRecord } from './api';

export type StudyTask = {
  id: string;
  goalId: string | null;
  topicId: string | null;
  materialId: string | null;
  title: string;
  detail: string;
  minutes: number;
  done: boolean;
  accent: string;
  status: StudySessionRecord['status'];
  kind: StudySessionRecord['kind'];
};

export type StudySessionDestination = 'quiz' | 'cards' | 'session';

export function studySessionDestination(session: Pick<StudySessionRecord, 'kind' | 'workType'>): StudySessionDestination {
  if (session.workType === 'quiz' || session.workType === 'practice' || (!session.workType && session.kind === 'practice')) return 'quiz';
  if (session.workType === 'flashcards' || session.workType === 'review' || (!session.workType && session.kind === 'review')) return 'cards';
  return 'session';
}

const accents: Record<StudySessionRecord['kind'], string> = {
  learn: '#39b9df',
  practice: '#6ccdea',
  review: '#77b9d8',
  focus: '#b8e8f5',
};

export function focusDurationSeconds(taskMinutes?: number | null, dailyMinutes?: number | null, fallbackMinutes = 25) {
  const selectedMinutes = taskMinutes && taskMinutes > 0
    ? taskMinutes
    : dailyMinutes && dailyMinutes > 0
      ? dailyMinutes
      : fallbackMinutes;
  return Math.round(Math.min(8 * 60, Math.max(1, selectedMinutes))) * 60;
}

export function remainingFocusSeconds(
  session: { plannedSeconds: number; focusedSeconds: number; startedAt?: string; status: 'running' | 'paused' },
  nowMilliseconds = Date.now(),
) {
  const elapsedSinceStart = session.status === 'running' && session.startedAt
    ? Math.max(0, Math.floor((nowMilliseconds - new Date(session.startedAt).getTime()) / 1000))
    : 0;
  return Math.max(0, session.plannedSeconds - session.focusedSeconds - elapsedSinceStart);
}

export function taskForSession<T extends { id: string }>(tasks: T[], studySessionId: string | null | undefined) {
  return studySessionId ? tasks.find((task) => task.id === studySessionId) : undefined;
}

export function nextTaskForGoal<T extends { goalId: string | null; status: string }>(tasks: T[], goalId: string | null | undefined) {
  if (!goalId) return undefined;
  const eligible = tasks.filter((task) => task.goalId === goalId && (task.status === 'planned' || task.status === 'in_progress'));
  return eligible.find((task) => task.status === 'in_progress') ?? eligible.find((task) => task.status === 'planned');
}

export function sessionsToTasks(sessions: StudySessionRecord[], topics: Pick<TopicRecord, 'id' | 'title'>[] = []): StudyTask[] {
  const topicNames = new Map(topics.map((topic) => [topic.id, topic.title.trim()]));
  const actionNames: Record<StudySessionRecord['kind'], string> = { learn: 'Learn', practice: 'Practice', review: 'Review', focus: 'Focus' };
  return sessions
    .filter((session) => session.status !== 'cancelled' && !session.isManualCalendarEvent)
    .slice()
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .map((session) => {
      const topic = session.topicId ? topicNames.get(session.topicId) : undefined;
      const detail = topic ? {
        learn: `Read ${topic}, then explain the main idea from memory.`,
        practice: `Answer a short quiz on ${topic}; retry any missed questions.`,
        review: `Recall ${topic} with flashcards, then flip to check.`,
        focus: `Focus on ${topic} for ${session.estimatedMinutes} minutes; write one question to revisit.`,
      }[session.kind] : session.description;
      return {
      id: session.id,
      goalId: session.goalId ?? null,
      topicId: session.topicId ?? null,
      materialId: session.materialId ?? null,
      title: topic ? `${actionNames[session.kind]}: ${topic}` : session.title,
      detail,
      minutes: session.estimatedMinutes,
      done: session.status === 'completed',
      accent: accents[session.kind],
      status: session.status,
      kind: session.kind,
      };
    });
}

export function materialIdsForStudyTool(
  materials: Pick<MaterialRecord, 'id' | 'status'>[],
  session?: Pick<StudySessionRecord, 'materialId'> | null,
  limit = 5,
) {
  const readyMaterials = materials.filter((material) => material.status === 'ready');
  if (session) {
    return session.materialId && readyMaterials.some((material) => material.id === session.materialId)
      ? [session.materialId]
      : [];
  }
  return readyMaterials.slice(0, Math.max(0, limit)).map((material) => material.id);
}
