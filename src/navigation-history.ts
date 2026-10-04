export type StudyNousHistoryState<Route extends string> = {
  studyNousRoute: Route;
  studyNousIndex: number;
};

export function canGoBackInBrowser(index: number, historyLength: number) {
  return index > 0 || historyLength > 1;
}

export function resolveRouteHistoryEntry<Route extends string>(
  state: unknown,
  urlRoute: unknown,
  isRoute: (value: unknown) => value is Route,
  fallback: Route,
): StudyNousHistoryState<Route> {
  if (state && typeof state === 'object') {
    const candidate = state as Partial<StudyNousHistoryState<Route>>;
    if (isRoute(candidate.studyNousRoute) && Number.isInteger(candidate.studyNousIndex) && candidate.studyNousIndex! >= 0) {
      return { studyNousRoute: candidate.studyNousRoute, studyNousIndex: candidate.studyNousIndex! };
    }
  }

  return { studyNousRoute: isRoute(urlRoute) ? urlRoute : fallback, studyNousIndex: 0 };
}
