import { describe, expect, it } from 'vitest';
import { focusDurationSeconds, materialIdsForStudyTool, nextTaskForGoal, remainingFocusSeconds, sessionsToTasks, studySessionDestination, taskForSession } from './study-data';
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

  it('keeps manually added calendar events out of generated task and to-do lists', () => {
    expect(sessionsToTasks([session({ isManualCalendarEvent: true, workType: 'quiz' })])).toEqual([]);
  });

  it('replaces legacy strategy-speak with a topic label and one concrete activity', () => {
    const task = sessionsToTasks(
      [session({ kind: 'review', topicId: 'topic-1', title: 'Target weak areas: Comprehensive Synthesis & Mastery Verification', description: 'Review foundational definitions and underlying principles.' })],
      [{ id: 'topic-1', title: 'Cell membrane' }],
    )[0];

    expect(task.title).toBe('Review: Cell membrane');
    expect(task.detail).toBe('Recall Cell membrane with flashcards, then flip to check.');
  });
});

describe('session task selection', () => {
  const task = (id: string, goalId: string, status: StudySessionRecord['status']) => ({
    id, goalId, topicId: null, materialId: null, title: id, detail: '', minutes: 25,
    done: false, accent: '#39b9df', status, kind: 'learn' as const,
  });

  it('chooses the current goal task instead of an in-progress task from an unrelated plan', () => {
    const olderPlanTask = task('older-plan-active', 'older-goal', 'in_progress');
    const currentGoalTask = task('current-goal-next', 'current-goal', 'planned');

    expect(nextTaskForGoal([olderPlanTask, currentGoalTask], 'current-goal')).toBe(currentGoalTask);
  });

  it('returns no default task until a goal is deliberately selected', () => {
    expect(nextTaskForGoal([task('a', 'goal-a', 'planned')], null)).toBeUndefined();
  });

  it('resolves chat task context only by the exact selected session ID', () => {
    const taskA = task('session-a', 'goal-a', 'in_progress');
    const taskB = task('session-b', 'goal-b', 'planned');

    expect(taskForSession([taskA, taskB], 'session-b')).toBe(taskB);
    expect(taskForSession([taskA, taskB], null)).toBeUndefined();
    expect(taskForSession([taskA, taskB], 'missing-session')).toBeUndefined();
  });
});

describe('calendar event destinations', () => {
  it.each([
    [{ kind: 'practice' as const, workType: 'quiz' as const }, 'quiz'],
    [{ kind: 'review' as const, workType: 'flashcards' as const }, 'cards'],
    [{ kind: 'learn' as const, workType: 'teach_me' as const }, 'session'],
    [{ kind: 'learn' as const, workType: 'general_study' as const }, 'session'],
  ])('opens the selected study tool for %s', (session, destination) => {
    expect(studySessionDestination(session)).toBe(destination);
  });
});

describe('focus timer duration', () => {
  it('uses the selected study-session duration instead of the daily goal duration', () => {
    expect(focusDurationSeconds(30, 50)).toBe(30 * 60);
  });

  it('uses the selected daily study time when no scheduled session is available', () => {
    expect(focusDurationSeconds(undefined, 50)).toBe(50 * 60);
  });

  it('uses a clear twenty-five-minute fallback when nothing has been selected', () => {
    expect(focusDurationSeconds(undefined, undefined)).toBe(25 * 60);
  });

  it('recalculates a running timer from its start timestamp after a delayed tick or app navigation', () => {
    expect(remainingFocusSeconds({ plannedSeconds: 1800, focusedSeconds: 120, startedAt: '2026-09-25T10:00:00.000Z', status: 'running' }, Date.parse('2026-09-25T10:00:30.000Z'))).toBe(1650);
  });

  it('does not subtract wall-clock time again from a paused timer', () => {
    expect(remainingFocusSeconds({ plannedSeconds: 1800, focusedSeconds: 120, startedAt: '2026-09-25T10:00:00.000Z', status: 'paused' }, Date.parse('2026-09-25T11:00:00.000Z'))).toBe(1680);
  });
});

describe('study tool material scope', () => {
  const materials = [
    { id: 'current', status: 'ready' as const },
    { id: 'other', status: 'ready' as const },
    { id: 'pending', status: 'processing' as const },
  ];

  it('keeps a planned activity attached only to its own ready material', () => {
    expect(materialIdsForStudyTool(materials, { materialId: 'current' })).toEqual(['current']);
  });

  it('does not fall back to unrelated files when a planned session relies on its goal materials', () => {
    expect(materialIdsForStudyTool(materials, { materialId: null })).toEqual([]);
  });

  it('uses a small recent set only for a standalone quiz or flashcard request', () => {
    expect(materialIdsForStudyTool(materials)).toEqual(['current', 'other']);
  });
});
