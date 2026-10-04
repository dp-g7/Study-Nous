export type CalendarBlock = {
  id: string;
  goalId?: string | null;
  title: string;
  kind: 'learn' | 'practice' | 'review' | 'focus';
  scheduledAt: string | Date;
  estimatedMinutes: number;
  status: 'planned' | 'in_progress' | 'completed' | 'missed' | 'cancelled';
  isManualCalendarEvent?: boolean;
};

export function normalizeCalendarBlocks(blocks: CalendarBlock[]) {
  const seen = new Set<string>();
  return blocks.filter((block) => {
    const date = new Date(block.scheduledAt);
    if (!block.id || !block.title.trim() || !Number.isFinite(date.getTime()) || !Number.isInteger(block.estimatedMinutes) || block.estimatedMinutes < 1 || block.estimatedMinutes > 720 || seen.has(block.id)) return false;
    seen.add(block.id);
    return true;
  }).map((block) => ({ ...block, scheduledAt: new Date(block.scheduledAt).toISOString(), source: block.isManualCalendarEvent ? 'manual' as const : 'planner' as const })).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.id.localeCompare(b.id));
}
