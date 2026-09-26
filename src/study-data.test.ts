import { describe, expect, it } from 'vitest';
import { sessionsToTasks } from './study-data';
import type { StudySessionRecord } from './api';

const session = (overrides: Partial<StudySessionRecord> = {}): StudySessionRecord => ({
  id: 'session-1',
  kind: 'learn',
  title: 'Review the source',
  description: 'Read the material and note key ideas.',
  scheduledAt: '2026-09-25T12:00:00.000Z',
  estimatedMinutes: 20,
  status: 'planned',
  ...overrides,
});

describe('sessionsToTasks', () => {
  it('maps persisted sessions into ordered, status-aware study tasks', () => {
    const tasks = sessionsToTasks([
      session({ id: 'later', scheduledAt: '2026-09-27T12:00:00.000Z', kind: 'review', status: 'completed' }),
      session({ id: 'earlier', scheduledAt: '2026-09-25T12:00:00.000Z', kind: 'practice' }),
    ]);

    expect(tasks.map(({ id }) => id)).toEqual(['earlier', 'later']);
    expect(tasks[0]).toMatchObject({ done: false, kind: 'practice', minutes: 20 });
    expect(tasks[1]).toMatchObject({ done: true, kind: 'review' });
  });

  it('does not show cancelled sessions as executable tasks', () => {
    expect(sessionsToTasks([session({ status: 'cancelled' })])).toEqual([]);
  });
});
