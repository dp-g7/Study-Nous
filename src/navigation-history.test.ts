import { describe, expect, it } from 'vitest';
import { canGoBackInBrowser, resolveRouteHistoryEntry } from './navigation-history';

describe('browser route history', () => {
  const isRoute = (value: unknown): value is 'home' | 'calendar' | 'quiz' =>
    value === 'home' || value === 'calendar' || value === 'quiz';

  it('uses the browser history when there is an actual previous entry', () => {
    expect(canGoBackInBrowser(2, 3)).toBe(true);
    expect(canGoBackInBrowser(0, 2)).toBe(true);
    expect(canGoBackInBrowser(0, 1)).toBe(false);
  });

  it('restores the exact route stored in a browser history entry', () => {
    expect(resolveRouteHistoryEntry({ studyNousRoute: 'calendar', studyNousIndex: 1 }, 'quiz', isRoute, 'home'))
      .toEqual({ studyNousRoute: 'calendar', studyNousIndex: 1 });
  });

  it('uses the route from an untracked browser entry without inventing a Home destination', () => {
    expect(resolveRouteHistoryEntry(null, 'calendar', isRoute, 'home'))
      .toEqual({ studyNousRoute: 'calendar', studyNousIndex: 0 });
    expect(resolveRouteHistoryEntry(null, 'not-an-app-route', isRoute, 'home'))
      .toEqual({ studyNousRoute: 'home', studyNousIndex: 0 });
  });
});
