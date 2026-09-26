import { describe, expect, it } from 'vitest';
import { addCalendarMonths, buildMonthGrid, formatCalendarMonth } from './calendar';

describe('buildMonthGrid', () => {
  it('aligns September 2026 to a Monday-first grid without invented dates', () => {
    const days = buildMonthGrid(2026, 8);

    expect(days).toHaveLength(35);
    expect(days.slice(0, 7)).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(days.slice(-7)).toEqual([28, 29, 30, null, null, null, null]);
  });

  it('includes leap day in February 2024', () => {
    expect(buildMonthGrid(2024, 1)).toContain(29);
  });

  it('supports real month and year navigation without mutating its date', () => {
    const december = new Date(2026, 11, 17);
    const january = addCalendarMonths(december, 1);

    expect(formatCalendarMonth(january)).toBe('January 2027');
    expect(january.getDate()).toBe(1);
    expect(december.getMonth()).toBe(11);
    expect(formatCalendarMonth(addCalendarMonths(january, -1))).toBe('December 2026');
  });

  it('renders every actual day for months of different lengths', () => {
    expect(buildMonthGrid(2026, 1).filter(Boolean)).toHaveLength(28);
    expect(buildMonthGrid(2028, 1).filter(Boolean)).toHaveLength(29);
    expect(buildMonthGrid(2026, 3).filter(Boolean)).toHaveLength(30);
    expect(buildMonthGrid(2026, 0).filter(Boolean)).toHaveLength(31);
  });
});
