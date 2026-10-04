import { describe, expect, it } from 'vitest';
import { shouldRestoreSessionToPlanned } from './session-rules';

describe('abandoned study-session recovery', () => {
  const now = new Date('2026-09-29T12:00:00.000Z');

  it('returns an in-progress session to planned after twelve idle hours', () => {
    expect(shouldRestoreSessionToPlanned('in_progress', '2026-09-28T23:59:59.000Z', now)).toBe(true);
  });

  it('does not expire a session at or before the twelve-hour boundary', () => {
    expect(shouldRestoreSessionToPlanned('in_progress', '2026-09-29T00:00:00.000Z', now)).toBe(false);
  });

  it('never changes a completed or planned session', () => {
    expect(shouldRestoreSessionToPlanned('completed', '2026-09-27T00:00:00.000Z', now)).toBe(false);
    expect(shouldRestoreSessionToPlanned('planned', '2026-09-27T00:00:00.000Z', now)).toBe(false);
  });
});
