import type { StudySessionRecord } from './api';

export type StudyTask = {
  id: string;
  title: string;
  detail: string;
  minutes: number;
  done: boolean;
  accent: string;
  status: StudySessionRecord['status'];
  kind: StudySessionRecord['kind'];
};

const accents: Record<StudySessionRecord['kind'], string> = {
  learn: '#39b9df',
  practice: '#6ccdea',
  review: '#77b9d8',
  focus: '#b8e8f5',
};

export function sessionsToTasks(sessions: StudySessionRecord[]): StudyTask[] {
  return sessions
    .filter((session) => session.status !== 'cancelled')
    .slice()
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .map((session) => ({
      id: session.id,
      title: session.title,
      detail: session.description,
      minutes: session.estimatedMinutes,
      done: session.status === 'completed',
      accent: accents[session.kind],
      status: session.status,
      kind: session.kind,
    }));
}
