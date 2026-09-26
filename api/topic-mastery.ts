export type TopicMasterySnapshot = {
  title: string;
  mastery: number;
  attempts: number;
  correctAttempts: number;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string | null;
};

function normalizeTopicTitle(title: string) {
  return title.toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function findTopicMastery(title: string, snapshots: TopicMasterySnapshot[]) {
  const normalized = normalizeTopicTitle(title);
  return snapshots.find((snapshot) => normalizeTopicTitle(snapshot.title) === normalized);
}
