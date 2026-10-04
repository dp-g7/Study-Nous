export type DeadlineValidationError = 'invalid' | 'past' | 'too_far';

export function deadlineInputBounds(today = new Date()) {
  const min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const max = `${today.getFullYear() + 1}-12-31`;
  return { min, max };
}

export function deadlineValidationError(value: string, now = new Date()): DeadlineValidationError | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'invalid';

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return 'invalid';

  const today = now.toISOString().slice(0, 10);
  if (value < today) return 'past';

  const lastAllowedDay = `${now.getUTCFullYear() + 1}-12-31`;
  if (value > lastAllowedDay) return 'too_far';

  return null;
}
