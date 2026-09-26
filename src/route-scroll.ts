type ScrollTarget = Pick<HTMLElement, 'scrollTo'>;

type RouteScrollTargets = {
  viewport: Pick<Window, 'scrollTo'>;
  documentRoot: Pick<HTMLElement, 'scrollTop'>;
  documentBody: Pick<HTMLElement, 'scrollTop'>;
  routeView?: ScrollTarget | null;
};

export function resetRouteScroll({ viewport, documentRoot, documentBody, routeView }: RouteScrollTargets) {
  const position: ScrollToOptions = { top: 0, left: 0, behavior: 'instant' };
  viewport.scrollTo(position);
  documentRoot.scrollTop = 0;
  documentBody.scrollTop = 0;
  routeView?.scrollTo(position);
}
