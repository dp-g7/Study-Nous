import { describe, expect, it } from 'vitest';
import { buildAdaptiveStudyPlan, calculateNextReview, rebalanceMissedSessions } from './study-rules';

describe('spaced review rules', () => {
  it('schedules an incorrect recall soon and lowers confidence', () => {
    const result = calculateNextReview({ rating: 'again', intervalDays: 8, easeFactor: 2.2, repetitions: 3 }, new Date('2026-09-25T10:00:00.000Z'));

    expect(result.intervalDays).toBe(1);
    expect(result.repetitions).toBe(0);
    expect(result.easeFactor).toBeLessThan(2.2);
    expect(result.dueAt.toISOString()).toBe('2026-09-26T10:00:00.000Z');
  });

  it('pushes strong recall further out while keeping ease within bounds', () => {
    const result = calculateNextReview({ rating: 'easy', intervalDays: 4, easeFactor: 2.2, repetitions: 2 }, new Date('2026-09-25T10:00:00.000Z'));

    expect(result.intervalDays).toBeGreaterThan(4);
    expect(result.repetitions).toBe(3);
    expect(result.easeFactor).toBeLessThanOrEqual(3);
  });
});

describe('missed session recovery', () => {
  it('redistributes unfinished work without exceeding the daily study budget', () => {
    const result = rebalanceMissedSessions([
      { id: 'a', scheduledDate: '2026-09-25', minutes: 10, status: 'missed' },
      { id: 'b', scheduledDate: '2026-09-26', minutes: 10, status: 'planned' },
      { id: 'c', scheduledDate: '2026-09-26', minutes: 10, status: 'planned' },
      { id: 'd', scheduledDate: '2026-09-27', minutes: 10, status: 'planned' },
    ], 'a', new Date('2026-09-25T12:00:00.000Z'), '2026-09-27', 20);
    const dailyMinutes = new Map<string, number>();
    for (const session of result.filter((entry) => entry.status === 'planned')) {
      dailyMinutes.set(session.scheduledDate, (dailyMinutes.get(session.scheduledDate) ?? 0) + session.minutes);
    }

    expect(result.find((session) => session.id === 'a:retry:2026-09-26')?.scheduledDate).toBe('2026-09-26');
    expect([...dailyMinutes.values()].every((minutes) => minutes <= 20)).toBe(true);
    expect(result.filter((session) => session.status === 'planned')).toHaveLength(4);
  });

  it('moves unfinished work into the remaining days without changing completed sessions', () => {
    const result = rebalanceMissedSessions([
      { id: 'a', scheduledDate: '2026-09-25', minutes: 25, status: 'missed' },
      { id: 'b', scheduledDate: '2026-09-26', minutes: 25, status: 'planned' },
      { id: 'c', scheduledDate: '2026-09-27', minutes: 25, status: 'completed' },
    ], 'a', new Date('2026-09-25T12:00:00.000Z'));

    expect(result.find((session) => session.id === 'a')?.status).toBe('missed');
    expect(result.find((session) => session.id === 'a:retry:2026-09-26')?.status).toBe('planned');
    expect(result.find((session) => session.id === 'c')?.scheduledDate).toBe('2026-09-27');
    expect(result.find((session) => session.id === 'b')?.scheduledDate).toBe('2026-09-27');
  });
});

describe('adaptive planning', () => {
  it('includes dedicated focus sessions in a goal plan', () => {
    const plan = buildAdaptiveStudyPlan(
      [{ id: 'topic', title: 'Cell systems', mastery: 0.55 }],
      new Date('2026-09-25T12:00:00.000Z'),
      new Date('2026-09-30T12:00:00.000Z'),
      40,
    );

    expect(plan.some((session) => session.kind === 'focus')).toBe(true);
    expect(plan.find((session) => session.kind === 'focus')?.title).toContain('Focus');
  });

  it('gives weak topics more frequent review while respecting the deadline and daily time budget', () => {
    const plan = buildAdaptiveStudyPlan([
      { id: 'weak', title: 'Weak concept', mastery: 0.2 },
      { id: 'strong', title: 'Strong concept', mastery: 0.9 },
    ], new Date('2026-09-25T12:00:00.000Z'), new Date('2026-09-30T12:00:00.000Z'), 40);
    const weakReviews = plan.filter((session) => session.topicId === 'weak' && session.kind === 'review');
    const strongReviews = plan.filter((session) => session.topicId === 'strong' && session.kind === 'review');
    const dailyMinutes = new Map<string, number>();
    for (const session of plan) dailyMinutes.set(session.scheduledDate, (dailyMinutes.get(session.scheduledDate) ?? 0) + session.estimatedMinutes);

    expect(weakReviews.length).toBeGreaterThan(strongReviews.length);
    expect(plan.every((session) => session.scheduledDate >= '2026-09-25' && session.scheduledDate <= '2026-09-30')).toBe(true);
    expect([...dailyMinutes.values()].every((minutes) => minutes <= 40)).toBe(true);
  });
});
