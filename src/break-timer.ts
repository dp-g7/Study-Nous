export function breakCapacityForStudyDuration(durationMinutes: number | null | undefined) {
  if (durationMinutes == null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return 2;
  if (durationMinutes < 50) return 2;
  if (durationMinutes < 75) return 3;
  if (durationMinutes < 100) return 4;
  if (durationMinutes < 125) return 5;
  if (durationMinutes < 150) return 6;
  if (durationMinutes < 180) return 7;
  return 8;
}

export function remainingBreakSeconds(endsAt: number, now = Date.now()) {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
