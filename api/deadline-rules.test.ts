import { describe, expect, it } from 'vitest';
import { deadlineInputBounds, deadlineValidationError } from '../shared/deadlines';

describe('deadlineValidationError', () => {
  const today = new Date('2026-09-29T12:00:00.000Z');

  it('sets the date-picker range from today through the end of next year', () => {
    expect(deadlineInputBounds(today)).toEqual({ min: '2026-09-29', max: '2027-12-31' });
  });

  it('accepts today and future dates through the end of next year', () => {
    expect(deadlineValidationError('2026-09-29', today)).toBeNull();
    expect(deadlineValidationError('2027-12-31', today)).toBeNull();
  });

  it('rejects dates before today', () => {
    expect(deadlineValidationError('2026-09-28', today)).toBe('past');
  });

  it('rejects dates after next calendar year, including far-future years', () => {
    expect(deadlineValidationError('2028-01-01', today)).toBe('too_far');
    expect(deadlineValidationError('2555-09-30', today)).toBe('too_far');
  });

  it('rejects impossible calendar dates', () => {
    expect(deadlineValidationError('2027-02-29', today)).toBe('invalid');
  });
});
