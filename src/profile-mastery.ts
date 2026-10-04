export type ProfileMasteryTopic = {
  id: string;
  title: string;
  mastery: number;
  attempts: number;
};

export type ProfileTopicStatus = 'Not practiced' | 'Needs practice' | 'Building' | 'Strong recall';

export function getProfileTopicStatus(topic: Pick<ProfileMasteryTopic, 'mastery' | 'attempts'>): ProfileTopicStatus {
  if (topic.attempts <= 0) return 'Not practiced';
  if (topic.mastery >= 0.75) return 'Strong recall';
  if (topic.mastery >= 0.4) return 'Building';
  return 'Needs practice';
}

export function consolidateMasteryTopics(topics: ProfileMasteryTopic[]): ProfileMasteryTopic[] {
  const consolidated = new Map<string, { topic: ProfileMasteryTopic; weightedMastery: number; weight: number }>();

  for (const topic of topics) {
    const normalizedTitle = topic.title.trim().toLocaleLowerCase();
    if (!normalizedTitle) continue;

    const attempts = Math.max(0, Number.isFinite(topic.attempts) ? topic.attempts : 0);
    const mastery = Math.max(0, Math.min(1, Number.isFinite(topic.mastery) ? topic.mastery : 0));
    const weight = Math.max(1, attempts);
    const existing = consolidated.get(normalizedTitle);

    if (existing) {
      existing.weightedMastery += mastery * weight;
      existing.weight += weight;
      existing.topic.attempts += attempts;
      continue;
    }

    consolidated.set(normalizedTitle, {
      topic: { ...topic, title: topic.title.trim(), mastery, attempts },
      weightedMastery: mastery * weight,
      weight,
    });
  }

  return [...consolidated.values()].map(({ topic, weightedMastery, weight }) => ({
    ...topic,
    mastery: weightedMastery / weight,
  }));
}
