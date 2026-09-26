import { describe, expect, it } from 'vitest';
import { findTopicMastery, type TopicMasterySnapshot } from './topic-mastery';

describe('topic mastery inheritance', () => {
  const previous: TopicMasterySnapshot = {
    title: 'Cell membrane',
    mastery: 0.24,
    attempts: 5,
    correctAttempts: 2,
    intervalDays: 3,
    easeFactor: 2.1,
    repetitions: 2,
    nextReviewAt: '2026-09-28T12:00:00.000Z',
  };

  it('matches the same concept despite case or punctuation differences', () => {
    expect(findTopicMastery('CELL—MEMBRANE', [previous])).toEqual(previous);
  });

  it('does not inherit mastery from a merely related but distinct concept', () => {
    expect(findTopicMastery('Cell membrane transport', [previous])).toBeUndefined();
  });
});
