import { describe, expect, it } from 'vitest';
import { chatThreadBelongsToSession, finalizeSocraticReply, safeCoachFallback } from './coach-rules';

const base = {
  intent: 'tutoring' as const, coachMessage: 'Look at what the prompt gives you.', hint: 'Start with the relationship.', guidingQuestion: 'Which quantity is known?', thinkingMove: 'retrieve' as const,
  nextAction: 'Name the known quantity.', directAnswerGiven: false,
};

describe('Socratic output gate', () => {
  it('keeps a single useful guiding question', () => {
    expect(finalizeSocraticReply(base, true)).toContain('Which quantity is known?');
  });
  it('falls back when the independent audit rejects an answer', () => {
    expect(finalizeSocraticReply(base, false)).toBe(safeCoachFallback);
  });
  it('falls back for a disguised direct answer', () => {
    expect(finalizeSocraticReply({ ...base, coachMessage: 'The answer is 42.' }, true)).toBe(safeCoachFallback);
  });
});

describe('chat session boundary', () => {
  it('allows a thread only in the session it was created for', () => {
    expect(chatThreadBelongsToSession('session-a', 'session-a')).toBe(true);
    expect(chatThreadBelongsToSession(null, null)).toBe(false);
    expect(chatThreadBelongsToSession(undefined, undefined)).toBe(false);
    expect(chatThreadBelongsToSession('session-a', 'session-b')).toBe(false);
    expect(chatThreadBelongsToSession(null, 'session-a')).toBe(false);
  });
});
