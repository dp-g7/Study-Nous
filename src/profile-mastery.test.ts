import { describe, expect, it } from 'vitest';
import { consolidateMasteryTopics, getProfileTopicStatus, type ProfileMasteryTopic } from './profile-mastery';

describe('Profile topic mastery summary', () => {
  it('combines duplicate topic names into a single attempt-weighted mastery row', () => {
    const topics: ProfileMasteryTopic[] = [
      { id: 'first', title: 'Active Hobby Selection', mastery: 0.25, attempts: 1 },
      { id: 'second', title: ' active hobby selection ', mastery: 0.75, attempts: 3 },
    ];

    expect(consolidateMasteryTopics(topics)).toEqual([
      { id: 'first', title: 'Active Hobby Selection', mastery: 0.625, attempts: 4 },
    ]);
  });

  it('keeps different topics separate and preserves their first-seen order', () => {
    const topics: ProfileMasteryTopic[] = [
      { id: 'biology', title: 'Cell Biology', mastery: 0.8, attempts: 2 },
      { id: 'math', title: 'Functions', mastery: 0.4, attempts: 1 },
    ];

    expect(consolidateMasteryTopics(topics)).toEqual(topics);
  });

  it('describes topic progress in plain language without exposing raw percentages', () => {
    expect(getProfileTopicStatus({ mastery: 0, attempts: 0 })).toBe('Not practiced');
    expect(getProfileTopicStatus({ mastery: 0.39, attempts: 2 })).toBe('Needs practice');
    expect(getProfileTopicStatus({ mastery: 0.4, attempts: 2 })).toBe('Building');
    expect(getProfileTopicStatus({ mastery: 0.75, attempts: 3 })).toBe('Strong recall');
  });
});
