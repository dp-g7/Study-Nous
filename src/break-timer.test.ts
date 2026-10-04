import { describe, expect, it } from 'vitest';
import { breakCapacityForStudyDuration, remainingBreakSeconds } from './break-timer';

describe('remainingBreakSeconds', () => {
  it('counts down using the end timestamp and rounds up partial seconds', () => {
    expect(remainingBreakSeconds(10_000, 8_501)).toBe(2);
    expect(remainingBreakSeconds(10_000, 9_000)).toBe(1);
  });

  it('stops at zero when the break has ended', () => {
    expect(remainingBreakSeconds(10_000, 10_000)).toBe(0);
    expect(remainingBreakSeconds(10_000, 12_000)).toBe(0);
  });
});

describe('breakCapacityForStudyDuration', () => {
  it.each([
    [0, 2], [49, 2],
    [50, 3], [74, 3],
    [75, 4], [99, 4],
    [100, 5], [124, 5],
    [125, 6], [149, 6],
    [150, 7], [179, 7],
    [180, 8], [240, 8],
  ])('gives a %i-minute study duration %i manual breaks', (duration, expected) => {
    expect(breakCapacityForStudyDuration(duration)).toBe(expected);
  });

  it('uses the short-session limit when the duration is unavailable', () => {
    expect(breakCapacityForStudyDuration(null)).toBe(2);
    expect(breakCapacityForStudyDuration(undefined)).toBe(2);
    expect(breakCapacityForStudyDuration(Number.NaN)).toBe(2);
  });
});
