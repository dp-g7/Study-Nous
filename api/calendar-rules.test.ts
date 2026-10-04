import { describe, expect, it } from 'vitest';
import { normalizeCalendarBlocks } from './calendar-rules';

describe('calendar normalization', () => {
  it('only projects valid planned blocks, deduplicated and ordered, without creating tasks', () => {
    const result = normalizeCalendarBlocks([
      { id: 'b', title: 'Review', kind: 'review', scheduledAt: '2026-09-28T12:00:00Z', estimatedMinutes: 20, status: 'planned' },
      { id: 'a', title: 'Learn', kind: 'learn', scheduledAt: '2026-09-27T12:00:00Z', estimatedMinutes: 30, status: 'completed' },
      { id: 'a', title: 'Duplicate', kind: 'learn', scheduledAt: '2026-09-27T12:00:00Z', estimatedMinutes: 30, status: 'planned' },
    ]);
    expect(result.map((block) => block.id)).toEqual(['a', 'b']);
    expect(result.every((block) => block.source === 'planner')).toBe(true);
  });

  it('preserves a manually created calendar event as a manual event', () => {
    const result = normalizeCalendarBlocks([
      { id: 'manual-1', title: 'Cell transport', kind: 'practice', scheduledAt: '2026-09-28T12:00:00Z', estimatedMinutes: 45, status: 'planned', isManualCalendarEvent: true },
    ]);

    expect(result).toMatchObject([{ id: 'manual-1', source: 'manual', isManualCalendarEvent: true }]);
  });
});
