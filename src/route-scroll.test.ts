import { describe, expect, it, vi } from 'vitest';
import { resetRouteScroll } from './route-scroll';

describe('resetRouteScroll', () => {
  it('resets restored document and page scroll immediately', () => {
    const viewport = { scrollTo: vi.fn() };
    const documentRoot = { scrollTop: 240 };
    const documentBody = { scrollTop: 240 };
    const routeView = { scrollTo: vi.fn() };

    resetRouteScroll({ viewport, documentRoot, documentBody, routeView });

    expect(viewport.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
    expect(documentRoot.scrollTop).toBe(0);
    expect(documentBody.scrollTop).toBe(0);
    expect(routeView.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });
});
