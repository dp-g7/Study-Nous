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

/** Calendar blocks are rescheduled in place; missing a block never manufactures a new session. */
export function rebalancePlannedBlocks<T extends RebalanceableSession>(sessions: T[], missedId: string, today: Date, deadline?: string): T[] {
  const tomorrow = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1)).toISOString().slice(0, 10);
  const updated = sessions.map((session) => ({ ...session }));
  const missed = updated.find((session) => session.id === missedId);
  if (!missed || !['planned', 'in_progress'].includes(missed.status)) return updated;
  missed.status = 'planned';
  const ordered = updated.filter((session) => session.status === 'planned').sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  let date = tomorrow;
  for (const session of ordered) {
    if (session.scheduledDate > date) date = session.scheduledDate;
    if (deadline && date > deadline) date = deadline;
    session.scheduledDate = date;
    const next = new Date(`${date}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    date = next.toISOString().slice(0, 10);
  }
  return updated;
}

export type PlanningTopic = { id: string; title: string; mastery: number; difficulty?: 'introductory' | 'intermediate' | 'advanced'; summary?: string; priority?: number };
export type PlannedStudySession = { topicId: string; kind: 'learn' | 'practice' | 'review' | 'focus'; title: string; description: string; scheduledDate: string; estimatedMinutes: number };

export function describeStudyAction(kind: PlannedStudySession['kind'], topicTitle: string, minutes = 25) {
  const topic = topicTitle.trim() || 'this topic';
  switch (kind) {
    case 'learn': return `Read your notes on ${topic}, then explain the main idea without looking.`;
    case 'practice': return `Answer a short quiz on ${topic}. Review each mistake and try it again.`;
    case 'review': return `Recall ${topic} with flashcards before turning each card over.`;
    case 'focus': return `Study ${topic} for ${minutes} minutes, then note one point to revisit.`;
  }
}

export type StudyGoalKind = 'understand_topic' | 'prepare_exam' | 'finish_exercises' | 'review_weak_points';

export function resolveStudyGoalKind(objective: string): StudyGoalKind {
  const value = objective.toLowerCase();
  if (value.includes('exam')) return 'prepare_exam';
  if (value.includes('exercise') || value.includes('problem')) return 'finish_exercises';
  if (value.includes('weak') || value.includes('gap')) return 'review_weak_points';
  return 'understand_topic';
}

const goalPhases: Record<StudyGoalKind, Array<{ title: string; kind: PlannedStudySession['kind'] }>> = {
  understand_topic: [
    { title: 'Learn', kind: 'learn' }, { title: 'Active recall', kind: 'practice' },
    { title: 'Explain', kind: 'practice' }, { title: 'Review', kind: 'review' },
  ],
  prepare_exam: [
    { title: 'Diagnose', kind: 'practice' }, { title: 'Review gaps', kind: 'review' },
    { title: 'Practice', kind: 'practice' }, { title: 'Fix mistakes', kind: 'practice' },
    { title: 'Active recall', kind: 'practice' }, { title: 'Exam check', kind: 'practice' },
  ],
  finish_exercises: [
    { title: 'Prioritize', kind: 'learn' }, { title: 'Solve', kind: 'practice' },
    { title: 'Check', kind: 'practice' }, { title: 'Retry', kind: 'review' },
  ],
  review_weak_points: [
    { title: 'Target weak areas', kind: 'review' }, { title: 'Active recall', kind: 'practice' },
    { title: 'Focused practice', kind: 'focus' }, { title: 'Final review', kind: 'review' },
  ],
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function adaptivePlanStepLimit(topics: PlanningTopic[], availableMinutes: number, dayCount: number, objective = 'Understand the topic') {
  if (!topics.length) return 0;
  if (availableMinutes <= 0 || dayCount <= 0) return 0;
  const kind = resolveStudyGoalKind(objective);
  const advancedCount = topics.filter((topic) => topic.difficulty === 'advanced').length;
  const weakCount = topics.filter((topic) => topic.mastery < 0.4).length;
  const timeBound = Math.ceil(availableMinutes / (advancedCount ? 20 : 30));
  const materialBound = topics.length * 2 + Math.min(2, advancedCount + (weakCount ? 1 : 0));
  const complexityAllowance = advancedCount + Math.ceil(weakCount / 2) + Math.max(0, topics.length - 1);
  const goalBound = Math.min(8, goalPhases[kind].length + complexityAllowance);
  return clamp(Math.min(timeBound, materialBound, goalBound), 2, 8);
}

export function buildAdaptiveStudyPlan(
  topics: PlanningTopic[],
  start: Date,
  deadline: Date,
  availableMinutes: number,
  objective = 'Understand the topic',
): PlannedStudySession[] {
  if (!topics.length || availableMinutes < 1) return [];
  const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const deadlineDay = Date.UTC(deadline.getUTCFullYear(), deadline.getUTCMonth(), deadline.getUTCDate());
  const dayCount = Math.floor((deadlineDay - startDay) / 86_400_000) + 1;
  if (dayCount < 1) return [];
  const stepLimit = adaptivePlanStepLimit(topics, availableMinutes, dayCount, objective);

  const candidateGroups = topics.map((topic) => {
    const weak = topic.mastery < 0.4 || topic.difficulty === 'advanced';
    const medium = topic.mastery < 0.75 || topic.difficulty === 'intermediate';
    const kinds: PlannedStudySession['kind'][] = weak
      ? ['learn', 'practice', 'review', 'review', 'focus']
      : medium
        ? ['learn', 'practice', 'review', 'focus']
        : ['practice', 'review', 'focus'];
    const fractions = weak ? [0, 0.24, 0.5, 0.76, 0.94] : medium ? [0.08, 0.4, 0.72, 0.94] : [0.42, 0.76, 0.96];
    const candidates = kinds.map((kind, index) => ({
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
    return { topic, candidates };
  }).sort((a, b) => a.topic.mastery - b.topic.mastery
    || (b.topic.difficulty === 'advanced' ? 1 : 0) - (a.topic.difficulty === 'advanced' ? 1 : 0)
    || a.topic.title.localeCompare(b.topic.title));

  const selected = [] as typeof candidateGroups[number]['candidates'];
  for (let round = 0; selected.length < stepLimit; round += 1) {
    let added = false;
    for (const group of candidateGroups) {
      const candidate = group.candidates[round];
      if (!candidate) continue;
      selected.push(candidate);
      added = true;
      if (selected.length >= stepLimit) break;
    }
    if (!added) break;
  }

  const phases = goalPhases[resolveStudyGoalKind(objective)];
  const goalShaped = selected.map((candidate, index) => {
    const phase = phases[Math.round(index * (phases.length - 1) / Math.max(1, selected.length - 1))];
    const topic = topics.find((item) => item.id === candidate.topicId);
    return {
      ...candidate,
      kind: phase.kind,
      title: `${phase.kind[0].toUpperCase()}${phase.kind.slice(1)}: ${topic?.title ?? 'Study topic'}`,
      description: describeStudyAction(phase.kind, topic?.title ?? 'this topic'),
    };
  });

  // The selected time is the budget for the whole plan, not a per-day allowance.
  // Allocate it in five-minute blocks so each generated step has a practical duration.
  const durationSlots = Math.floor(availableMinutes / 5);
  const stepCount = Math.min(goalShaped.length, durationSlots);
  if (stepCount === 0) return [];
  const slotsPerStep = Math.floor(durationSlots / stepCount);
  const extraSlots = durationSlots % stepCount;
  const scheduled = goalShaped.slice(0, stepCount).map((candidate, index) => {
    const estimatedMinutes = (slotsPerStep + (index < extraSlots ? 1 : 0)) * 5;
    const dayOrder = Array.from({ length: dayCount }, (_, day) => day)
      .sort((a, b) => Math.abs(a - candidate.targetDay) - Math.abs(b - candidate.targetDay) || a - b);
    const dayIndex = dayOrder[0] ?? 0;
    const scheduledDay = new Date(startDay + dayIndex * 86_400_000);
    return {
      topicId: candidate.topicId,
      kind: candidate.kind,
      title: candidate.title,
      description: describeStudyAction(candidate.kind, topics.find((topic) => topic.id === candidate.topicId)?.title ?? 'this topic', estimatedMinutes),
      scheduledDate: scheduledDay.toISOString().slice(0, 10),
      estimatedMinutes,
    };
  });
  return scheduled.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}
