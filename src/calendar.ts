export function buildMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const mondayOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const cellCount = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - mondayOffset + 1;
    return day < 1 || day > daysInMonth ? null : day;
  });
}

export function addCalendarMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function formatCalendarMonth(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
}

export function formatCalendarDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
}

export function latestActiveGoalId(goals: Array<{ id: string; status: string; createdAt: string }>): string | null {
  return goals.filter((goal) => goal.status === 'active')
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0]?.id ?? null;
}

export function explicitCalendarEventsOnly<T extends { isManualCalendarEvent?: boolean }>(sessions: T[]): T[] {
  return sessions.filter((session) => session.isManualCalendarEvent === true);
}
