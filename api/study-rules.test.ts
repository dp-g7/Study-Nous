import { describe, expect, it } from 'vitest';
import { buildAdaptiveStudyPlan, calculateNextReview, describeStudyAction, rebalanceMissedSessions, rebalancePlannedBlocks } from './study-rules';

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
  it('keeps generated plans between one and eight actionable steps', () => {
    const plan = buildAdaptiveStudyPlan(
      Array.from({ length: 8 }, (_, index) => ({ id: String(index), title: `Concept ${index + 1}`, mastery: 0.1 })),
      new Date('2026-09-25T12:00:00.000Z'),
      new Date('2026-10-16T12:00:00.000Z'),
      180,
    );

    expect(plan.length).toBeGreaterThanOrEqual(1);
    expect(plan.length).toBeLessThanOrEqual(8);
  });

  it('adds steps for larger, harder material and for more available study time', () => {
    const start = new Date('2026-09-25T12:00:00.000Z');
    const deadline = new Date('2026-10-16T12:00:00.000Z');
    const smallTopics = [{ id: 'a', title: 'One concept', mastery: 0.9 as const, difficulty: 'introductory' as const }, { id: 'b', title: 'Related detail', mastery: 0.9 as const, difficulty: 'introductory' as const }];
    const moreTimeTopics = smallTopics.map((topic) => ({ ...topic }));
    const small = buildAdaptiveStudyPlan(smallTopics, start, deadline, 15);
    const moreTime = buildAdaptiveStudyPlan(moreTimeTopics, start, deadline, 90);
    const complex = buildAdaptiveStudyPlan(
      Array.from({ length: 6 }, (_, index) => ({ id: String(index), title: `Difficult concept ${index + 1}`, mastery: 0.15, difficulty: 'advanced' as const })),
      start,
      deadline,
      90,
    );

    expect(small.length).toBeGreaterThanOrEqual(1);
    expect(moreTime.length).toBeGreaterThan(small.length);
    expect(complex.length).toBeGreaterThan(moreTime.length);
    expect(complex.length).toBeLessThanOrEqual(8);
  });

  it('keeps the minimum two short steps within a ten-minute total budget', () => {
    const plan = buildAdaptiveStudyPlan(
      [{ id: 'topic', title: 'One concept', mastery: 0.5 }],
      new Date('2026-09-25T12:00:00.000Z'),
      new Date('2026-09-25T12:00:00.000Z'),
      10,
    );

    expect(plan).toHaveLength(2);
    expect(plan.every((session) => session.estimatedMinutes === 5)).toBe(true);
    expect(plan.reduce((total, session) => total + session.estimatedMinutes, 0)).toBeLessThanOrEqual(10);
  });

  it('keeps the generated steps within the total study-time budget', () => {
    const plan = buildAdaptiveStudyPlan([
      { id: 'a', title: 'First idea', mastery: 0.9, difficulty: 'introductory' },
      { id: 'b', title: 'Second idea', mastery: 0.9, difficulty: 'introductory' },
    ], new Date('2026-09-25T12:00:00.000Z'), new Date('2026-10-16T12:00:00.000Z'), 50);

    expect(plan.length).toBeGreaterThanOrEqual(2);
    expect(plan.reduce((total, session) => total + session.estimatedMinutes, 0)).toBe(50);
  });

  it('uses a plain topic-specific action that matches the selected goal phase', () => {
    const plan = buildAdaptiveStudyPlan(
      [{ id: 'topic', title: 'Cell systems', mastery: 0.55 }],
      new Date('2026-09-25T12:00:00.000Z'),
      new Date('2026-09-30T12:00:00.000Z'),
      40, 'Review weak points',
    );

    expect(plan).toHaveLength(2);
    expect(plan[0].kind).toBe('review');
    expect(plan[0].title).toBe('Review: Cell systems');
    expect(plan[0].description).toContain('flashcards');
  });

  it('keeps weak-topic planning within the total time budget and the deadline', () => {
    const plan = buildAdaptiveStudyPlan([
      { id: 'weak', title: 'Weak concept', mastery: 0.2 },
      { id: 'strong', title: 'Strong concept', mastery: 0.9 },
    ], new Date('2026-09-25T12:00:00.000Z'), new Date('2026-09-30T12:00:00.000Z'), 40);
    const weakReviews = plan.filter((session) => session.topicId === 'weak' && session.kind === 'review');
    const strongReviews = plan.filter((session) => session.topicId === 'strong' && session.kind === 'review');
    const totalMinutes = plan.reduce((total, session) => total + session.estimatedMinutes, 0);

    expect(plan.some((session) => session.topicId === 'weak')).toBe(true);
    expect(plan.every((session) => session.scheduledDate >= '2026-09-25' && session.scheduledDate <= '2026-09-30')).toBe(true);
    expect(totalMinutes).toBe(40);
  });
  it('reschedules a missed block in place without creating another session', () => {
    const blocks = [
      { id: 'a', scheduledDate: '2026-09-25', minutes: 20, status: 'planned' as const },
      { id: 'b', scheduledDate: '2026-09-26', minutes: 20, status: 'planned' as const },
    ];
    const result = rebalancePlannedBlocks(blocks, 'a', new Date('2026-09-25T12:00:00Z'), '2026-09-30');
    expect(result).toHaveLength(2);
    expect(result.find((block) => block.id === 'a')?.scheduledDate).toBe('2026-09-26');
  });
  it('can use eight steps for a large difficult exam but never a ninth', () => {
    const plan = buildAdaptiveStudyPlan(
      Array.from({ length: 12 }, (_, index) => ({ id: String(index), title: `Unit ${index + 1}`, mastery: 0.2, difficulty: 'advanced' as const })),
      new Date('2026-09-25T12:00:00Z'), new Date('2026-10-16T12:00:00Z'), 240, 'Prepare for an exam',
    );
    expect(plan).toHaveLength(8);
  });

  it('gives each step one short, plain-language action for its matching tool', () => {
    expect(describeStudyAction('learn', 'Cell membranes')).toContain('explain the main idea');
    expect(describeStudyAction('practice', 'Cell membranes')).toContain('short quiz');
    expect(describeStudyAction('review', 'Cell membranes')).toContain('flashcards');
    expect(describeStudyAction('focus', 'Cell membranes', 25)).toContain('25 minutes');
  });
});
