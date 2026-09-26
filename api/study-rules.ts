export type RecallRating = 'again' | 'hard' | 'good' | 'easy';

export type ReviewState = {
  rating: RecallRating;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
};

export type ReviewSchedule = {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  dueAt: Date;
};

export function calculateNextReview(state: ReviewState, reviewedAt: Date): ReviewSchedule {
  const easeDelta: Record<RecallRating, number> = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 };
  const easeFactor = Math.min(3, Math.max(1.3, state.easeFactor + easeDelta[state.rating]));
  const repetitions = state.rating === 'again' ? 0 : state.repetitions + 1;
  const intervalDays = state.rating === 'again'
    ? 1
    : state.rating === 'hard'
      ? Math.max(1, Math.ceil(state.intervalDays * 1.2))
      : state.repetitions === 0
        ? 1
        : state.repetitions === 1
          ? 3
          : Math.max(1, Math.ceil(state.intervalDays * easeFactor * (state.rating === 'easy' ? 1.3 : 1)));
  const dueAt = new Date(reviewedAt);
  dueAt.setUTCDate(dueAt.getUTCDate() + intervalDays);
  return { intervalDays, easeFactor, repetitions, dueAt };
}

export type RebalanceableSession = {
  id: string;
  scheduledDate: string;
  minutes: number;
  status: 'planned' | 'in_progress' | 'completed' | 'missed';
  title?: string;
};

export function rebalanceMissedSessions(
  sessions: RebalanceableSession[],
  missedSessionId: string,
  now: Date,
  deadline?: string,
  minutesPerDay?: number,
): RebalanceableSession[] {
  const ordered = sessions.map((session) => ({ ...session }));
  const missed = ordered.find((session) => session.id === missedSessionId);
  if (!missed || missed.status === 'completed') return ordered;
  missed.status = 'missed';
  const dayAfter = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const retryDate = dayAfter.toISOString().slice(0, 10);
  const retryId = `${missedSessionId}:retry:${retryDate}`;
  if (deadline && retryDate > deadline) return ordered;
  if (ordered.some((session) => session.id === retryId)) return ordered;

  const shiftedDate = (date: string) => {
    const shifted = new Date(`${date}T00:00:00.000Z`);
    shifted.setUTCDate(shifted.getUTCDate() + 1);
    const result = shifted.toISOString().slice(0, 10);
    return deadline && result > deadline ? date : result;
  };
  for (const session of ordered) {
    if ((!minutesPerDay || minutesPerDay < 1) && session.id !== missedSessionId && session.status === 'planned' && session.scheduledDate >= retryDate) {
      session.scheduledDate = shiftedDate(session.scheduledDate);
    }
  }
  const retry = { ...missed, id: retryId, scheduledDate: retryDate, status: 'planned' as const, title: missed.title ? `Revisit: ${missed.title}` : undefined };
  if (!minutesPerDay || minutesPerDay < 1) return [...ordered, retry];

  const movable = [...ordered.filter((session) => session.id !== missedSessionId && session.status === 'planned'), retry]
    .map((session) => ({ session, earliest: session.scheduledDate < retryDate ? retryDate : session.scheduledDate }))
    .sort((a, b) => a.earliest.localeCompare(b.earliest) || (a.session.id === retryId ? -1 : b.session.id === retryId ? 1 : a.session.id.localeCompare(b.session.id)));
  const start = Date.parse(`${retryDate}T00:00:00.000Z`);
  const end = deadline ? Date.parse(`${deadline}T00:00:00.000Z`) : start + movable.length * 86_400_000;
  const dayCount = Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
  const usedMinutes = Array.from({ length: dayCount }, () => 0);
  for (const item of movable) {
    const earliestDay = Math.max(0, Math.floor((Date.parse(`${item.earliest}T00:00:00.000Z`) - start) / 86_400_000));
    let dayIndex = -1;
    for (let index = earliestDay; index < dayCount; index += 1) {
      if (usedMinutes[index] + item.session.minutes <= minutesPerDay) {
        dayIndex = index;
        break;
      }
    }
    if (dayIndex < 0) dayIndex = dayCount - 1;
    usedMinutes[dayIndex] += item.session.minutes;
    item.session.scheduledDate = new Date(start + dayIndex * 86_400_000).toISOString().slice(0, 10);
  }
  return ordered.filter((session) => session.status !== 'planned').concat(movable.map((item) => item.session));
}

export type PlanningTopic = { id: string; title: string; mastery: number };
export type PlannedStudySession = { topicId: string; kind: 'learn' | 'practice' | 'review' | 'focus'; title: string; description: string; scheduledDate: string; estimatedMinutes: number };

export function buildAdaptiveStudyPlan(
  topics: PlanningTopic[],
  start: Date,
  deadline: Date,
  minutesPerDay: number,
): PlannedStudySession[] {
  if (!topics.length || minutesPerDay < 1) return [];
  const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const deadlineDay = Date.UTC(deadline.getUTCFullYear(), deadline.getUTCMonth(), deadline.getUTCDate());
  const dayCount = Math.floor((deadlineDay - startDay) / 86_400_000) + 1;
  if (dayCount < 1) return [];

  const candidates = topics.flatMap((topic) => {
    const weak = topic.mastery < 0.4;
    const medium = topic.mastery < 0.75;
    const kinds: PlannedStudySession['kind'][] = weak
      ? ['learn', 'practice', 'review', 'review', 'focus']
      : medium
        ? ['learn', 'practice', 'review', 'focus']
        : ['practice', 'review', 'focus'];
    const fractions = weak ? [0, 0.24, 0.5, 0.76, 0.94] : medium ? [0.08, 0.4, 0.72, 0.94] : [0.42, 0.76, 0.96];
    return kinds.map((kind, index) => ({
      topicId: topic.id,
      kind,
      title: `${kind === 'learn' ? 'Learn' : kind === 'practice' ? 'Practice' : kind === 'focus' ? 'Focus' : 'Review'} · ${topic.title}`,
      description: kind === 'learn'
        ? `Build a clear explanation of ${topic.title} from your study material.`
        : kind === 'practice'
          ? `Retrieve and apply ${topic.title} without looking at your notes first.`
          : kind === 'focus'
            ? `Work in a focused study block on ${topic.title}, with distractions put away.`
            : `Use spaced recall to strengthen ${topic.title} before your deadline.`,
      targetDay: Math.round((dayCount - 1) * fractions[index]),
      priority: topic.mastery,
    }));
  }).sort((a, b) => a.priority - b.priority || a.targetDay - b.targetDay);

  const totalCapacity = dayCount * minutesPerDay;
  const sessionLimit = Math.max(1, Math.floor(totalCapacity / 5));
  const selected = candidates.slice(0, sessionLimit);
  const sessionsPerDay = Math.max(1, Math.ceil(selected.length / dayCount));
  const estimatedMinutes = Math.max(5, Math.min(30, Math.floor(minutesPerDay / sessionsPerDay)));
  const minutesUsed = Array.from({ length: dayCount }, () => 0);
  const scheduled = selected.flatMap((candidate) => {
    const dayOrder = Array.from({ length: dayCount }, (_, day) => day)
      .sort((a, b) => Math.abs(a - candidate.targetDay) - Math.abs(b - candidate.targetDay) || a - b);
    const dayIndex = dayOrder.find((day) => minutesUsed[day] + estimatedMinutes <= minutesPerDay);
    if (dayIndex === undefined) return [];
    minutesUsed[dayIndex] += estimatedMinutes;
    const scheduledDay = new Date(startDay + dayIndex * 86_400_000);
    return [{
      topicId: candidate.topicId,
      kind: candidate.kind,
      title: candidate.title,
      description: candidate.description,
      scheduledDate: scheduledDay.toISOString().slice(0, 10),
      estimatedMinutes,
    }];
  });
  return scheduled.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}
