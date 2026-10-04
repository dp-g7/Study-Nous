export function shouldRestoreSessionToPlanned(status: string, updatedAt: string | Date, now: Date, idleHours = 12) {
  if (status !== 'in_progress') return false;
  const updated = new Date(updatedAt).getTime();
  return Number.isFinite(updated) && now.getTime() - updated > idleHours * 60 * 60 * 1000;
}
