// Isolated review fixture. All API calls are intercepted; no real user data is read or changed.
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import App from '../src/App';
import '../src/styles.css';
import type { FocusSessionRecord } from '../src/api';

const params = new URLSearchParams(location.search);
const automatic = params.get('source') === 'automatic';
const review = { focus: { id:'break-review-focus', studySessionId:'break-review-session', status:'running', startedAt:new Date().toISOString(), plannedSeconds:3600, focusedSeconds:0 } as FocusSessionRecord, patches:[] as Array<Record<string,unknown>> };
Object.assign(window, { studyBreakReview:review });
localStorage.setItem('studynous:manual-break-counts:v1', JSON.stringify({ 'break-review-session':automatic ? 2 : 0 }));
localStorage.setItem('studynous:auto-break-progress:v1', JSON.stringify({ 'break-review-session':automatic ? 2099 : 0 }));
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname;
  if (!path.startsWith('/api/')) return originalFetch(input, options);
  let body:unknown;
  if (path === '/api/bootstrap') body = { goals:[], materials:[], sessions:[], topics:[], decks:[], sound:{ soundName:'Deep brown sound', volume:0.5 } };
  else if (path === '/api/focus-sessions/active') body = { focusSession:review.focus };
  else if (path === '/api/focus-sessions/break-review-focus' && options?.method === 'PATCH') {
    const change = JSON.parse(String(options.body));
    review.patches.push(change);
    review.focus = { ...review.focus, ...change, ...(change.status === 'running' ? { startedAt:new Date().toISOString() } : {}) };
    body = { focusSession:review.focus };
  } else return Response.json({ error:{ code:'REVIEW_ROUTE_NOT_FOUND', message:`No review fixture for ${path}` } }, { status:404 });
  return Response.json(body);
};

if (params.has('frame')) {
  const observeFilm = new MutationObserver(() => {
    const film = document.querySelector<HTMLVideoElement>('.study-break-video');
    if (!film || film.dataset.reviewFrame) return;
    film.dataset.reviewFrame = 'true';
    const seek = () => { film.currentTime = Number(params.get('frame')); film.pause(); };
    if (film.readyState >= 1) seek();
    else film.addEventListener('loadedmetadata', seek, { once:true });
  });
  observeFilm.observe(document.body, { childList:true, subtree:true });
}
createRoot(document.getElementById('root')!).render(<App/>);
