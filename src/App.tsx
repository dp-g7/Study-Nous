import { type CSSProperties, type FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
 ArrowLeft, ArrowRight, BarChart3, BookOpen, Brain, CalendarDays, Check, CheckCircle2,
 ChevronDown, ChevronLeft, ChevronRight, CirclePause, Clock3, Cloud, FileImage, FileText, Flame,
 Headphones, Home, Library, ListChecks, LockKeyhole, Maximize2, MessageCircle, Minimize2, MoreHorizontal, Music2,
 MapPin, Menu, Pause, Pencil, Play, Plus, RotateCcw, Search, Send, Settings2, Sparkles, Target,
 TimerReset, Trash2, Upload, Volume2, WandSparkles, X, Zap, NotebookPen
} from 'lucide-react';
import { addCalendarMonths, buildMonthGrid, explicitCalendarEventsOnly, formatCalendarDate, formatCalendarMonth, latestActiveGoalId } from './calendar';
import { FocusSoundPlayer, focusSoundOptions } from './focus-sound';
import { resetRouteScroll } from './route-scroll';
import { canGoBackInBrowser, resolveRouteHistoryEntry, type StudyNousHistoryState } from './navigation-history';
import { GenerationError, GenerationFeedback } from './generation-feedback';
import { authClient } from './auth';
import { AuthScreen } from './auth-screen';
import { clearAccountStorage, createAccountStorage, type AccountStorage } from './account-storage';
import { RecallCard } from './recall-card';
import { cleanUiText } from './ui-text';
import { FocusCompletionModal, ReadyToFocusModal } from './focus-timer-modals';
import { api, ApiClientError, type AppBootstrap, type FocusSessionRecord, type MaterialRecord, type PlanStepRecord, type StudyGoalRecord, type StudySessionRecord, type TopicRecord } from './api';
import { deadlineInputBounds } from '../shared/deadlines';
import { focusDurationSeconds, materialIdsForStudyTool, nextTaskForGoal, remainingFocusSeconds, sessionsToTasks, studySessionDestination, taskForSession, type StudyTask } from './study-data';
import { breakCapacityForStudyDuration, remainingBreakSeconds } from './break-timer';
import { StudyBreakExperience, type StudyBreakState } from './study-break-screen';
import { nextSessionForPlanSteps, planStepStatusLabel, resolvePlanStepsScreen, stepsForPlan } from './plan-steps';
import { filterLibraryDecks, filterLibraryMaterials, getLibraryMaterialKind, type LibraryFilter } from './library-catalog';
import { consolidateMasteryTopics, getProfileTopicStatus, type ProfileMasteryTopic } from './profile-mastery';
import { avatarSourceFor, normalizeDisplayName, persistProfileIdentity, profileAvatarOptions, readProfileIdentity, type ProfileAvatarId, type ProfileIdentity } from './profile-identity';
import {
 consumeSelectedFlashcardDeck,
 consumeSelectedFlashcardDeckId,
 getFlashcardAction,
 getSavedFlashcardDecks,
 saveFlashcardDeck,
 selectSavedFlashcardDeck,
 type FlashcardStorage,
 type SavedFlashcardDeck,
} from './flashcards';

type Route = 'home' | 'study-choice' | 'setup' | 'plan' | 'session' | 'quiz' | 'cards' | 'calendar' | 'library' | 'progress' | 'sounds';
const appRoutes: Route[] = ['home', 'study-choice', 'setup', 'plan', 'session', 'quiz', 'cards', 'calendar', 'library', 'progress', 'sounds'];
type AppRouteHistoryState = StudyNousHistoryState<Route>;
function isAppRoute(value: unknown): value is Route { return typeof value === 'string' && appRoutes.includes(value as Route); }
type Material = { name: string; type: string; size: string };
type Task = StudyTask;
type StudyChatMode = 'socratic' | 'productive';
type StudyChatEntry = { id: string; title: string; mode: StudyChatMode; studySessionId: string | null; updatedAt: string | number };
const pendingStudyChatModeStorageKey = 'studynous:pending-chat-mode';
const pendingSessionBrowserStorageKey = 'studynous:open-session-browser';
const pendingSavedQuizStorageKey = 'studynous:open-saved-quiz';
const studyThreadStorageKey = (mode: StudyChatMode, sessionId: string | null) => `studynous:thread:${sessionId ?? 'general'}:${mode}`;

const studySessionStatusLabels: Record<StudySessionRecord['status'], string> = {
 planned: 'Planned',
 in_progress: 'In progress',
 completed: 'Completed',
 missed: 'Missed',
 cancelled: 'Cancelled',
};

function StudySessionPicker({ sessions, goals, selectedStudySessionId, onSelect, disabled = false }: {
 sessions: StudySessionRecord[];
 goals: StudyGoalRecord[];
 selectedStudySessionId: string | null;
 onSelect: (id: string) => void;
 disabled?: boolean;
}) {
 const [open, setOpen] = useState(false);
 const [query, setQuery] = useState('');
 const dialogRef = useRef<HTMLDialogElement>(null);
 const searchRef = useRef<HTMLInputElement>(null);
 const availableSessions = useMemo(() => sessions.filter((session) => session.status !== 'cancelled'), [sessions]);
 const selectedSession = availableSessions.find((session) => session.id === selectedStudySessionId);
 const goalFor = (session: StudySessionRecord) => goals.find((goal) => goal.id === session.goalId);
 const sessionTitle = (session: StudySessionRecord) => session.title;
 const sessionMeta = (session: StudySessionRecord) => {
 const goal = goalFor(session);
 const date = new Date(session.scheduledAt);
 const scheduledDate = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
 return [goal?.subject || goal?.title || 'Study session', studySessionStatusLabels[session.status], `${session.estimatedMinutes} min`, scheduledDate].filter(Boolean).join(' · ');
 };
 const filteredSessions = availableSessions.filter((session) => `${sessionTitle(session)} ${sessionMeta(session)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const closePicker = () => { setOpen(false); setQuery(''); };

 useEffect(() => {
 const dialog = dialogRef.current;
 if (!dialog) return;
 if (open && !dialog.open) {
 dialog.showModal();
 searchRef.current?.focus();
 } else if (!open && dialog.open) dialog.close();
 }, [open]);

 return <div className="study-central-session-picker">
 <span className="study-central-session-picker-label">Study session</span>
 <button type="button" className="study-central-session-picker-trigger" aria-haspopup="dialog" aria-expanded={open} aria-label={`Study session: ${selectedSession ? `${sessionMeta(selectedSession)} — ${sessionTitle(selectedSession)}` : availableSessions.length ? 'Choose a study session' : 'No study sessions available'}`} disabled={disabled || !availableSessions.length} onClick={() => setOpen(true)}>
 <span className="study-central-session-picker-mark" aria-hidden="true"><CalendarDays/></span>
 <span className="study-central-session-picker-copy">
 <strong>{selectedSession ? sessionTitle(selectedSession) : availableSessions.length ? 'Choose a session' : 'No sessions yet'}</strong>
 <small>{selectedSession ? (goalFor(selectedSession)?.subject || goalFor(selectedSession)?.title || studySessionStatusLabels[selectedSession.status]) : availableSessions.length ? 'Switch your study context' : 'Start a study session first'}</small>
 </span>
 {selectedSession && <span className={`study-central-session-status status-${selectedSession.status}`}>{studySessionStatusLabels[selectedSession.status]}</span>}
 <ChevronDown className="study-central-session-picker-chevron" aria-hidden="true"/>
 </button>
 <dialog ref={dialogRef} className="study-session-picker-dialog" aria-labelledby="study-session-picker-title" onCancel={(event) => { event.preventDefault(); closePicker(); }} onClose={closePicker} onClick={(event) => { if (event.target === dialogRef.current) closePicker(); }}>
 <section className="study-session-picker-panel">
 <header className="study-session-picker-heading">
 <span className="study-session-picker-kicker">Study Central</span>
 <button type="button" className="study-session-picker-close" aria-label="Close session picker" onClick={closePicker}><X/></button>
 <h2 id="study-session-picker-title">Choose a session</h2>
 <p>Keep your chat and study tools with the right work.</p>
 </header>
 <label className="study-session-picker-search"><Search aria-hidden="true"/><input ref={searchRef} type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search sessions or subjects" aria-label="Search study sessions"/></label>
 <div className="study-session-picker-count" aria-live="polite">{filteredSessions.length} {filteredSessions.length === 1 ? 'session' : 'sessions'}</div>
 {filteredSessions.length ? <ul className="study-session-picker-list" aria-label="Study sessions">
 {filteredSessions.map((session) => <li key={session.id}>
 <button type="button" className="study-session-picker-option" aria-pressed={session.id === selectedStudySessionId} onClick={() => { onSelect(session.id); closePicker(); }}>
 <span className="study-session-picker-option-copy"><strong>{sessionTitle(session)}</strong><small>{sessionMeta(session)}</small></span>
 {session.id === selectedStudySessionId ? <Check aria-hidden="true"/> : <ChevronRight aria-hidden="true"/>}
 </button>
 </li>)}
 </ul> : <p className="study-session-picker-empty" role="status">No sessions match “{query}”. Try another title or subject.</p>}
 </section>
 </dialog>
 </div>;
}

function StudyCentralHistory({ chats, sessions, selectedChatId, selectedSessionId, onOpenChat, onDeleteChat, onOpenSession, onDeleteSession, initialTab = 'chats' }: {
 chats: StudyChatEntry[];
 sessions: StudySessionRecord[];
 selectedChatId?: string | null;
 selectedSessionId: string | null;
 onOpenChat: (entry: StudyChatEntry) => void;
 onDeleteChat: (entry: StudyChatEntry) => Promise<void>;
 onOpenSession: (id: string) => void;
 onDeleteSession: (session: StudySessionRecord) => Promise<void>;
 initialTab?: 'chats' | 'sessions';
}) {
 const [activeTab, setActiveTab] = useState<'chats' | 'sessions'>(initialTab);
 const [confirmingDelete, setConfirmingDelete] = useState<{ kind: 'chat' | 'session'; id: string } | null>(null);
 const [deletingKey, setDeletingKey] = useState<string | null>(null);
 const [deleteError, setDeleteError] = useState('');
 const visibleSessions = useMemo(() => {
 const priority: Record<StudySessionRecord['status'], number> = { in_progress: 0, planned: 1, completed: 2, missed: 3, cancelled: 4 };
 return sessions.filter((session) => session.status !== 'cancelled').slice().sort((first, second) => {
 const statusOrder = priority[first.status] - priority[second.status];
 if (statusOrder) return statusOrder;
 return first.status === 'planned'
 ? first.scheduledAt.localeCompare(second.scheduledAt)
 : second.scheduledAt.localeCompare(first.scheduledAt);
 });
 }, [sessions]);
 const remove = async (key: string, action: () => Promise<void>) => {
 setDeletingKey(key);
 setDeleteError('');
 try { await action(); setConfirmingDelete(null); }
 catch (cause) { setDeleteError(explainAccessError(cause)); }
 finally { setDeletingKey(null); }
 };

 return <div className="study-central-history">
 <div className="study-central-history-heading"><span>Browse history</span></div>
 <div className="study-central-history-tabs" role="group" aria-label="History type">
 <button type="button" aria-pressed={activeTab === 'chats'} onClick={() => setActiveTab('chats')}>Chats <small>{chats.length}</small></button>
 <button type="button" aria-pressed={activeTab === 'sessions'} onClick={() => setActiveTab('sessions')}>Sessions <small>{visibleSessions.length}</small></button>
 </div>
 {deleteError && <p className="study-central-history-error" role="alert">{deleteError}</p>}
 {activeTab === 'chats' ? chats.length ? <div className="study-central-history-list">{chats.map((entry) => <div key={entry.id} className={`study-central-history-row ${selectedChatId === entry.id ? 'selected' : ''}`}>
 <button type="button" className="study-central-history-open" disabled={deletingKey === `chat:${entry.id}`} onClick={() => onOpenChat(entry)}><span>{entry.title}</span><small>{entry.mode === 'socratic' ? 'Socratic coach' : 'Study chat'}</small></button>
 {confirmingDelete?.kind === 'chat' && confirmingDelete.id === entry.id
 ? <span className="study-central-history-confirm"><span>Delete chat?</span><button type="button" onClick={() => { setConfirmingDelete(null); setDeleteError(''); }}>Cancel</button><button type="button" className="confirm-delete" disabled={deletingKey === `chat:${entry.id}`} onClick={() => void remove(`chat:${entry.id}`, () => onDeleteChat(entry))}>{deletingKey === `chat:${entry.id}` ? 'Deleting...' : 'Delete'}</button></span>
 : <button type="button" className="study-central-history-delete" aria-label={`Delete ${entry.title}`} title="Delete chat" onClick={() => { setConfirmingDelete({ kind: 'chat', id: entry.id }); setDeleteError(''); }}><Trash2/></button>}
 </div>)}</div> : <p className="study-central-history-empty">Your conversations will appear here.</p>
 : visibleSessions.length ? <div className="study-central-history-list">{visibleSessions.map((session) => {
 const date = new Date(session.scheduledAt);
 const scheduledDate = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
 const metadata = [studySessionStatusLabels[session.status], scheduledDate, `${session.estimatedMinutes} min`].filter(Boolean).join(' | ');
 return <div key={session.id} className={`study-central-history-row ${selectedSessionId === session.id ? 'selected' : ''}`}>
 <button type="button" className="study-central-history-open" disabled={deletingKey === `session:${session.id}`} aria-current={selectedSessionId === session.id ? 'true' : undefined} onClick={() => onOpenSession(session.id)}><span>{session.title}</span><small>{metadata}</small></button>
 {confirmingDelete?.kind === 'session' && confirmingDelete.id === session.id
 ? <span className="study-central-history-confirm"><span>Delete session?</span><button type="button" onClick={() => { setConfirmingDelete(null); setDeleteError(''); }}>Cancel</button><button type="button" className="confirm-delete" disabled={deletingKey === `session:${session.id}`} onClick={() => void remove(`session:${session.id}`, () => onDeleteSession(session))}>{deletingKey === `session:${session.id}` ? 'Deleting...' : 'Delete'}</button></span>
 : <button type="button" className="study-central-history-delete" aria-label={`Delete session ${session.title}`} title="Delete session" onClick={() => { setConfirmingDelete({ kind: 'session', id: session.id }); setDeleteError(''); }}><Trash2/></button>}
 </div>;
 })}</div> : <p className="study-central-history-empty">Your study sessions will appear here.</p>}
 </div>;
}

function useBrowserFullscreen() {
 const [active, setActive] = useState(false);
 useEffect(() => {
 const sync = () => setActive(Boolean(document.fullscreenElement));
 document.addEventListener('fullscreenchange', sync);
 sync();
 return () => document.removeEventListener('fullscreenchange', sync);
 }, []);
 const toggle = useCallback(async () => {
 try {
 if (document.fullscreenElement) await document.exitFullscreen();
 else await document.documentElement.requestFullscreen();
 } catch { /* Fullscreen is optional; the study layout remains usable if the browser declines it. */ }
 }, []);
 return { active, toggle };
}

const quizQuestions = [
 { q: 'Which organelle is mainly responsible for producing ATP?', options: ['Nucleus', 'Mitochondrion', 'Ribosome', 'Golgi apparatus'], answer: 1, hint: "Think of the cell's energy conversion system." },
 { q: 'Why is the cell membrane described as selectively permeable?', options: ['It blocks everything', 'It controls what enters and leaves', 'It creates proteins', 'It stores DNA'], answer: 1, hint: 'Focus on regulation rather than complete separation.' },
 { q: 'What is the strongest link between ribosomes and the rough ER?', options: ['Both store water', 'Both produce ATP', 'They cooperate in protein production', 'They digest waste'], answer: 2, hint: 'One builds; the other helps process and transport.' },
];

const cards: [string,string][] = [
 ['Mitochondrion', "The mitochondrion is the site of cellular respiration and produces ATP, the cell's main energy currency."],
 ['Selective permeability', 'The membrane allows some substances through while restricting others.'],
 ['Ribosome -> Rough ER', 'Ribosomes assemble proteins; the rough ER folds and transports many of them.'],
 ['Nucleus', "The nucleus stores DNA and helps direct the cell's growth, function, and reproduction."],
 ['Cell membrane', 'A flexible boundary that protects the cell and regulates exchange with its surroundings.'],
 ['Cytoplasm', 'The fluid-filled interior where organelles are suspended and many reactions take place.'],
 ['Ribosome', 'A small cellular structure that builds proteins by linking amino acids in order.'],
 ['Rough endoplasmic reticulum', 'A membrane network that folds and transports proteins made by attached ribosomes.'],
 ['Golgi apparatus', 'A stack of membranes that modifies, sorts, and packages proteins for delivery.'],
 ['Lysosome', 'A membrane-bound compartment that breaks down waste and worn-out cell parts.'],
 ['Diffusion', 'Particles spread from an area of higher concentration toward an area of lower concentration.'],
 ['Osmosis', 'Water moves across a selectively permeable membrane toward the more concentrated solution.'],
];

const pageVariants = {
 enter: { opacity: 0, y: 18, scale: .992, filter: 'blur(7px)' },
 center: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
 exit: { opacity: 0, y: -12, scale: 1.006, filter: 'blur(5px)' },
};

function Orb({ compact = false }: { compact?: boolean }) {
 const ref = useRef<HTMLDivElement>(null);
 const reduce = useReducedMotion();
 useGSAP(() => {
 if (reduce || !ref.current) return;
 gsap.to(ref.current.querySelectorAll('.orb-ring'), { rotate: 360, duration: 18, repeat: -1, ease: 'none', stagger: 1.2 });
 gsap.to(ref.current.querySelector('.orb-core'), { scale: 1.08, duration: 2.7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
 }, { scope: ref, dependencies: [reduce] });
 return <div ref={ref} className={`orb ${compact ? 'orb--compact' : ''}`} aria-hidden="true">
 <div className="orb-glow" /><div className="orb-ring ring-a" /><div className="orb-ring ring-b" /><div className="orb-ring ring-c" /><div className="orb-ring ring-d" /><div className="orb-ring ring-e" />
 <span className="orb-node node-a" /><span className="orb-node node-b" /><span className="orb-node node-c" /><span className="orb-node node-d" />
 <div className="orb-core"><Sparkles size={compact ? 18 : 28} /></div>
 </div>;
}

function Logo() { return <button className="logo" onClick={() => location.reload()} aria-label="StudyNous home"><span className="logo-mark"><Brain size={19}/></span><span>StudyNous</span></button>; }

function IconButton({ label, children, onClick, active = false }: { label: string; children: React.ReactNode; onClick?: () => void; active?: boolean }) {
 return <motion.button whileTap={{ scale: .92 }} className={`icon-button ${active ? 'is-active' : ''}`} aria-label={label} title={label} onClick={onClick}>{children}</motion.button>;
}

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { children: React.ReactNode };

function PrimaryButton({ children, className = '', ...props }: ActionButtonProps) {
 return <button {...props} className={`primary action-primary ${className}`}>{children}</button>;
}

function SecondaryButton({ children, className = '', ...props }: ActionButtonProps) {
 return <button {...props} className={`secondary action-secondary ${className}`}>{children}</button>;
}

function TertiaryButton({ children, className = '', ...props }: ActionButtonProps) {
 return <button {...props} className={`tertiary-action ${className}`}>{children}</button>;
}

function ChoiceCard({ selected, children, className = '', ...props }: ActionButtonProps & { selected: boolean }) {
 return <button {...props} aria-pressed={selected} className={`choice-card ${selected ? 'selected' : ''} ${className}`}>
 {selected ? <CheckCircle2 aria-hidden="true" /> : <span className="choice-dot" aria-hidden="true" />}
 <span>{children}</span>
 </button>;
}

function SegmentedChoice({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
 return <button type="button" aria-pressed={selected} className={`segmented-choice ${selected ? 'selected' : ''}`} onClick={onClick}>
 <span>{label}</span>{selected && <Check aria-hidden="true" />}
 </button>;
}

function Pill({ children, tone = '' }: { children: React.ReactNode; tone?: string }) {
 return <span className={`pill ${tone} ${tone === 'success' ? '' : 'paper-tab'}`}>
 <span className="pill-content">{children}</span>
 </span>;
}

type CollageVariant = 'home' | 'upload';

const collageAssets: Record<CollageVariant, { file: string; className: string }[]> = {
 home: [
 { file: '01_open-study-notebook.webp', className: 'collage-home-notebook' },
 { file: '04_brain-study-page.webp', className: 'collage-home-brain' },
 ],
 upload: [
 { file: '09_key-points-note-sheet.webp', className: 'collage-upload-pages' },
 { file: '08_scan-notes-phone.webp', className: 'collage-upload-phone' },
 { file: '05_physics-note-sheet.webp', className: 'collage-upload-key-points' },
 { file: '10_notes-research-todo-tabs.webp', className: 'collage-upload-tabs' },
 { file: 'mountain-progress.webp', className: 'collage-upload-mountain' },
 ],
};

function CollageLayer({ variant }: { variant: CollageVariant }) {
 return <div className={`collage-layer collage-layer--${variant}`} aria-hidden="true">
 {collageAssets[variant].map(asset => <img key={asset.file} className={`collage-piece ${asset.className}`} src={`/collage-web/${asset.file}`} alt="" />)}
 </div>;
}

function Page({ children, className = '' }: { children: React.ReactNode; className?: string }) {
 const reduce = useReducedMotion();
 return <motion.main variants={reduce ? undefined : pageVariants} initial="enter" animate="center" exit="exit" transition={{ duration: .48, ease: [0.16, 1, 0.3, 1] }} className={`page ${className}`}><span className="page-doodle" aria-hidden="true"/>{children}</motion.main>;
}

function Dock({ route, go, avatarSrc }: { route: Route; go: (r: Route) => void; avatarSrc: string }) {
 const activeRoute = route === 'cards' || route === 'quiz' ? 'session' : route;
 const items: [Route, string, string][] = [
 ['home', 'Home', 'home-collage'], ['calendar', 'Calendar', 'calendar-collage'],
 ['session', 'Study Central', 'study-central-collage'], ['sounds', 'Focus Sounds', 'focus-sounds-collage'],
 ['library', 'Library', 'library-collage'], ['progress', 'Profile', 'profile-collage'],
 ];
 return <nav className="dock" aria-label="Main navigation">{items.map(([r, label, icon], i) =>
 <button key={r} aria-label={label} aria-current={activeRoute === r ? 'page' : undefined} onClick={() => go(r)} className={`${activeRoute === r ? 'active' : ''} ${i === 2 ? 'dock-primary' : ''}`}>
 <span className="dock-icon"><img className={r === 'progress' ? 'dock-persona' : undefined} src={r === 'progress' ? avatarSrc : `/navigation-icons/${icon}.png`} alt="" width={30} height={30} draggable={false}/></span><span className="dock-label">{label}</span>
 </button>)}</nav>;
}

function ProfileIdentityPanel({ identity, accountEmail, onAvatarChange, onNameSave, onSignOut, onAccountDeleted, onClose }: {
 identity: ProfileIdentity;
 accountEmail: string;
 onAvatarChange: (id: ProfileAvatarId) => void;
 onNameSave: (name: string) => void;
 onSignOut: () => void;
 onAccountDeleted: () => void;
 onClose: () => void;
}) {
 const [name, setName] = useState(identity.displayName);
 const [deleteOpen, setDeleteOpen] = useState(false);
 const [deleteEmail, setDeleteEmail] = useState('');
 const [deletePassword, setDeletePassword] = useState('');
 const [deleteConfirmation, setDeleteConfirmation] = useState('');
 const [deleteError, setDeleteError] = useState('');
 const [deleteBusy, setDeleteBusy] = useState(false);
 const reducedMotion = useReducedMotion();
 const panelRef = useRef<HTMLElement>(null);
 const normalizedName = normalizeDisplayName(name);
 const canUseName = normalizedName.length > 0;
 const nameChanged = normalizedName !== identity.displayName;
 const handleAccountDeletion = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  setDeleteError('');
  if (deleteEmail.trim().toLocaleLowerCase() !== accountEmail.trim().toLocaleLowerCase()) {
   setDeleteError('Enter the email address shown above to confirm this account.');
   return;
  }
  if (deleteConfirmation !== 'DELETE MY STUDY DATA') {
   setDeleteError('Type DELETE MY STUDY DATA exactly to continue.');
   return;
  }
  if (!authClient) {
   setDeleteError('Account deletion is unavailable until secure sign-in is connected.');
   return;
  }
  setDeleteBusy(true);
  let studyDataDeleted = false;
  try {
   const reauthenticated = await authClient.signIn.email({ email: accountEmail, password: deletePassword });
   if (reauthenticated.error) throw new Error(reauthenticated.error.message);
   await api.delete('/api/account/data', { confirmation: 'DELETE MY STUDY DATA' });
   studyDataDeleted = true;
   const deleted = await authClient.deleteUser({ password: deletePassword });
   if (deleted.error) throw new Error(deleted.error.message);
   onAccountDeleted();
  } catch (cause) {
   const message = cause instanceof Error ? cause.message : 'Account deletion could not be completed.';
   setDeleteError(studyDataDeleted
    ? 'Your study data has been deleted, but the sign-in account is still open. Try again to finish closing it.'
    : message);
  } finally {
   setDeleteBusy(false);
  }
 };

 useEffect(() => {
  const previousOverflow = document.body.style.overflow;
  const previousFocus = document.activeElement as HTMLElement | null;
  const closeOnEscape = (event: KeyboardEvent) => {
   if (event.key === 'Escape') { onClose(); return; }
   if (event.key !== 'Tab') return;
   const controls = panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
   if (!controls?.length) return;
   const first = controls[0];
   const last = controls[controls.length - 1];
   if (!panelRef.current?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); return; }
   if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
   else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  document.body.style.overflow = 'hidden';
  window.addEventListener('keydown', closeOnEscape);
  panelRef.current?.querySelector<HTMLElement>('.profile-identity-close')?.focus();
  return () => {
   document.body.style.overflow = previousOverflow;
   window.removeEventListener('keydown', closeOnEscape);
   if (previousFocus?.isConnected) previousFocus.focus();
  };
 }, [onClose]);

 return createPortal(<motion.div className="profile-identity-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reducedMotion ? undefined : { opacity: 0 }}>
  <motion.section ref={panelRef} className="profile-identity-panel" role="dialog" aria-modal="true" aria-labelledby="profile-identity-title" initial={reducedMotion ? false : { opacity: 0, y: 24, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reducedMotion ? undefined : { opacity: 0, y: 18, scale: .98 }} transition={{ duration: .22, ease: 'easeOut' }}>
   <span className="profile-identity-grab" aria-hidden="true"/>
   <div className="profile-identity-panel-head"><h2 id="profile-identity-title">Your profile</h2><button type="button" className="profile-identity-close" onClick={onClose} aria-label="Close profile identity"><X size={19}/></button></div>
   <fieldset className="profile-identity-avatars"><legend>Choose your avatar</legend><div className="profile-identity-avatar-row">{profileAvatarOptions.map((avatar) => <button key={avatar.id} type="button" className={`profile-identity-choice ${identity.avatarId === avatar.id ? 'selected' : ''}`} aria-label={avatar.label} aria-pressed={identity.avatarId === avatar.id} onClick={() => onAvatarChange(avatar.id)}><span className="profile-identity-portrait"><img src={avatar.src} alt=""/></span></button>)}</div></fieldset>
   <form className="profile-identity-name" onSubmit={(event) => { event.preventDefault(); if (!canUseName) return; if (nameChanged) onNameSave(normalizedName); onClose(); }}>
    <label htmlFor="profile-display-name">Your name</label>
    <input id="profile-display-name" type="text" autoComplete="given-name" maxLength={32} value={name} onChange={(event) => setName(event.target.value)} aria-describedby="profile-name-note"/>
    <small id="profile-name-note">This is how StudyNous will greet you.</small>
    <button className="profile-identity-save" type="submit" disabled={!canUseName}>{!canUseName ? 'Enter your name' : nameChanged ? 'Save changes' : 'Done'}{canUseName && nameChanged && <ArrowRight size={16}/>}</button>
   </form>
   <div className="profile-account-session"><span>Signed in as</span><strong>{accountEmail}</strong><button type="button" onClick={onSignOut}>Sign out</button></div>
   <section className="profile-account-delete">
    <button type="button" className="profile-account-delete-toggle" aria-expanded={deleteOpen} aria-controls="profile-delete-account-form" onClick={() => { setDeleteOpen((open) => !open); setDeleteError(''); }}><Trash2 size={15}/>{deleteOpen ? 'Close account deletion' : 'Delete account'}</button>
    {deleteOpen && <form id="profile-delete-account-form" className="profile-account-delete-form" onSubmit={(event) => void handleAccountDeletion(event)}>
     <p>This permanently removes your study sessions, goals, chats, quizzes, flashcards, materials, and uploaded files.</p>
     <label htmlFor="profile-delete-email">Confirm your email</label>
     <input id="profile-delete-email" type="email" autoComplete="email" value={deleteEmail} onChange={(event) => setDeleteEmail(event.target.value)} required/>
     <label htmlFor="profile-delete-password">Password</label>
     <input id="profile-delete-password" type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required/>
     <label htmlFor="profile-delete-confirmation">Type DELETE MY STUDY DATA</label>
     <input id="profile-delete-confirmation" type="text" autoComplete="off" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} required/>
     {deleteError && <p className="profile-account-delete-error" role="alert">{deleteError}</p>}
     <button className="profile-account-delete-submit" type="submit" disabled={deleteBusy || !deleteEmail.trim() || !deletePassword || deleteConfirmation !== 'DELETE MY STUDY DATA'}>{deleteBusy ? 'Deleting…' : 'Permanently delete account'}</button>
    </form>}
   </section>
  </motion.section>
 </motion.div>, document.body);
}

function Topbar({ identity, onOpenIdentity }: { identity: ProfileIdentity; onOpenIdentity: () => void }) {
 return <header className="topbar"><Logo/><div className="top-actions"><IconButton label="Search"><Search size={19}/></IconButton><IconButton label="Settings"><Settings2 size={19}/></IconButton><button className="avatar" onClick={onOpenIdentity} aria-label={`Edit profile identity for ${identity.displayName}`}><img src={avatarSourceFor(identity.avatarId)} alt=""/></button></div></header>;
}

function LegacyHomeScreen({ go }: { go: (r: Route) => void }) {
 const userName = readProfileIdentity().displayName;

 return <Page>
 <section className="home-intro">
 <div className="home-greeting">
 <span className="home-date paper-tab"><b>Thursday, 17 September</b></span>
 <h1>Hey,<br/><em>{userName}.</em></h1>

 </div>
 <img className="home-mountain" src="/collage-web/mountain-progress.webp" alt="" aria-hidden="true"/>
 </section>
 <section className="home-grid">
 <motion.button className="hero-card span-7" whileHover={{ y: -4 }} onClick={() => go('setup')}>
 <div className="hero-copy"><h2>Biology review</h2><p className="session-meta"><Clock3/> 18:30 <i/> - 50 min</p><span className="cta">Start session <ArrowRight size={18}/></span></div>
 <div className="hero-visual"><img className="collage-piece collage-home-ideas" src="/collage-web/good-ideas.webp" alt="" aria-hidden="true"/></div>
 </motion.button>
 <div className="glass-card span-5 focus-card"><div className="focus-content"><div className="card-head"><div><span className="eyebrow">Today</span><h3>Focus rhythm</h3></div><Pill tone="success"><Flame size={14}/> 6 day streak</Pill></div><div className="focus-main"><div><div className="rhythm-bars">{[42,68,55,81,76,92,64].map((h,i)=><div key={i} className={i===5?'today':''}><motion.span initial={{height:0}} animate={{height:`${h}%`}} transition={{delay:.1+i*.05,duration:.7,ease:[.16,1,.3,1]}}/><small>{['F','S','S','M','T','W','T'][i]}</small></div>)}</div><div className="focus-total"><strong>3h 42m</strong><span>focused this week</span></div></div></div></div></div>
 <div className="up-next-head span-12"><span className="paper-tab"><b>Up next</b></span><TertiaryButton onClick={() => go('calendar')}>View all <ArrowRight/></TertiaryButton></div>
 <div className="quick-actions span-12">
 <button className="tool-card" onClick={() => go('calendar')}><CalendarDays/><span><small>Up next</small><strong>Biology review</strong><em>Today | 18:30</em></span><ChevronRight/></button>
 <button className="tool-card" onClick={() => go('cards')}><RotateCcw/><span><small>Keep fresh</small><strong>12 flashcards</strong><em>4 need attention</em></span><ChevronRight/></button>
 <button className="tool-card optional-tool" onClick={() => go('quiz')}><Target/><span><small>Quick check</small><strong>5-minute quiz</strong><em>Cell systems</em></span><ChevronRight/></button>
 </div>
 </section>
 </Page>;
}

function HomeScreen({ go, bootstrap, tasks, displayName }: { go: (r: Route) => void; bootstrap: AppBootstrap; tasks: Task[]; displayName: string }) {
 const userName = displayName;
 const now = new Date();
 const activeGoalId = latestActiveGoalId(bootstrap.goals);
 const nextTask = nextTaskForGoal(tasks, activeGoalId);
 const nextTaskTitle = nextTask?.title.replace(/^(?:learn|practice|review|focus)(?:\s*[-:]\s*|\s+)/i, '') ?? '';
 const nextTaskKind = nextTask?.kind ?? '';
 const nextGoal = bootstrap.goals.find((goal) => goal.id === activeGoalId) ?? bootstrap.goals[0];
 const dueCards = bootstrap.decks.reduce((total, deck) => total + deck.dueCount, 0);
 const thisWeek = Array.from({ length: 7 }, (_, index) => {
 const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
 const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
 const count = bootstrap.sessions.filter((session) => session.status === 'completed' && (() => { const date = new Date(session.completedAt || session.scheduledAt); return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` === key; })()).length;
 return { day, count };
 });
 const maximum = Math.max(1, ...thisWeek.map((item) => item.count));
 const scheduledAt = nextTask ? bootstrap.sessions.find((session) => session.id === nextTask.id)?.scheduledAt : undefined;
 return <Page><section className="home-intro"><div className="home-greeting"><span className="home-date paper-tab"><b>{now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</b></span><h1>Hey,<br/><em>{userName}.</em></h1></div><img className="home-mountain" src="/collage-web/mountain-progress.webp" alt="" aria-hidden="true"/></section>
 <section className="home-grid"><motion.button className="hero-card span-7" aria-label={nextTask ? `Start studying: ${nextTask.title}` : 'Create your first study goal'} whileHover={{ y: -4 }} onClick={() => go(nextTask ? 'study-choice' : 'setup')}><div className="hero-copy"><h2 title={nextTask?.title}>{nextTask ? nextTaskTitle : (nextGoal?.title || 'Create your first study goal')}</h2><p className="session-meta"><Clock3/> {scheduledAt ? new Date(scheduledAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'Choose a deadline'} <i/> {nextTask ? `${nextTask.minutes} min` : 'Plan a session'}</p><span className="cta">{nextTask ? 'Start studying' : 'Create a plan'} <ArrowRight size={18}/></span></div><div className="hero-visual"><img className="collage-piece collage-home-ideas" src="/collage-web/good-ideas.webp" alt="" aria-hidden="true"/></div></motion.button>
 <div className="glass-card span-5 focus-card"><div className="focus-content"><div className="card-head"><div><span className="eyebrow">This week</span><h3>Study rhythm</h3></div><Pill tone="success"><Flame size={14}/> {bootstrap.sessions.filter((session) => session.status === 'completed').length} completed</Pill></div><div className="focus-main"><div><div className="rhythm-bars">{thisWeek.map(({ day, count }) => <div key={day.toISOString()} className={day.toDateString() === now.toDateString() ? 'today' : ''} title={`${count} sessions completed`}><motion.span initial={{ height: 0 }} animate={{ height: `${Math.max(8, count / maximum * 100)}%` }} transition={{ duration: .5 }}/><small>{day.toLocaleDateString('en-US', { weekday: 'narrow' })}</small></div>)}</div><div className="focus-total"><strong>{bootstrap.materials.length}</strong><span>materials connected</span></div></div></div></div></div>
 <div className="up-next-head span-12"><span className="paper-tab"><b>Study plan</b></span><TertiaryButton onClick={() => go('calendar')}>View calendar <ArrowRight/></TertiaryButton></div>
 <div className="quick-actions span-12"><button className="tool-card goal-action-card" title={nextTask?.title} onClick={() => go('calendar')}><img className="tool-card-collage" src="/collage-web/home-goal-cutout.png" alt="" aria-hidden="true" loading="lazy" decoding="async"/><span><small>Next planned</small><strong>{nextTask ? nextTaskTitle : 'No session planned'}</strong><em>{scheduledAt ? new Date(scheduledAt).toLocaleDateString('en-US') : 'Add a goal and deadline'}</em></span><ChevronRight/></button><button className="tool-card flashcard-action-card" onClick={() => go('cards')}><img className="tool-card-collage" src="/collage-web/home-flashcards-cutout.png" alt="" aria-hidden="true" loading="lazy" decoding="async"/><span><small>Active recall</small><strong>{bootstrap.decks.length ? `${bootstrap.decks.length} flashcard sets` : 'Create flashcards'}</strong><em>{dueCards ? `${dueCards} cards due` : 'Review from your materials'}</em></span><ChevronRight/></button><button className="tool-card optional-tool" onClick={() => go('quiz')}><Target/><span><small>Check understanding</small><strong>{bootstrap.topics.length ? `${bootstrap.topics.length} topics available` : 'Create a quiz'}</strong><em>Questions from your learning context</em></span><ChevronRight/></button></div>
 </section></Page>;
}

function StudyChoiceScreen({ sessions, go, goBack, onStartNewSession }: { sessions: StudySessionRecord[]; go: (r: Route) => void; goBack: () => void; onStartNewSession: () => void }) {
 const reduceMotion = useReducedMotion();
 const existingCount = sessions.filter((session) => session.status === 'in_progress' || session.status === 'completed').length;
 const browseSessions = () => {
 try { window.sessionStorage.setItem(pendingSessionBrowserStorageKey, 'true'); } catch { /* The history remains available from the Study Central menu. */ }
 go('session');
 };
 return <motion.main className="study-choice-screen" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, ease: [0.16, 1, 0.3, 1] }}>
 <header className="study-choice-header">
      <button type="button" className="study-choice-back" onClick={goBack}><ArrowLeft aria-hidden="true"/><span>Back</span></button>
 <div className="study-choice-brand"><span><Brain aria-hidden="true"/></span><b>StudyNous</b></div>

 </header>
 <section className="study-choice-content" aria-labelledby="study-choice-title">
 <div className="study-choice-intro"><h1 id="study-choice-title">How would you like<br/><em>to study today?</em></h1><p>Pick up a session you already have, or bring something new to your desk.</p></div>
 <div className="study-choice-grid">
 <button type="button" className="study-choice-card study-choice-card--continue" onClick={browseSessions}>

 <span className="study-choice-art study-choice-art--notebook" aria-hidden="true"><img src="/collage-web/study-session-continue.png" alt=""/></span>
 <span className="study-choice-copy"><strong>Continue existing session</strong><small>Browse your saved sessions and carry on from where you paused.</small><span className="study-choice-action">Browse sessions <ArrowRight aria-hidden="true"/></span></span>
 <span className="study-choice-count">{existingCount ? `${existingCount} saved ${existingCount === 1 ? 'session' : 'sessions'}` : 'Your study history'}</span>
 </button>
 <button type="button" className="study-choice-card study-choice-card--new" onClick={onStartNewSession}>

 <span className="study-choice-art study-choice-art--upload" aria-hidden="true"><img src="/collage-web/study-session-new.png" alt=""/></span>
 <span className="study-choice-copy"><strong>Start a new session</strong><small>Upload your material and shape a fresh study plan around it.</small><span className="study-choice-action">Upload material <ArrowRight aria-hidden="true"/></span></span>

 </button>
 </div>
 </section>
 </motion.main>;
}

function SetupActionPortal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
 const [mounted, setMounted] = useState(false);
 useEffect(() => setMounted(true), []);
 if (!mounted) return null;
 return createPortal(<div className={`setup-action-portal ${className}`}>{children}</div>, document.body);
}

function formatAvailableTime(totalMinutes: number) {
 const hours = Math.floor(totalMinutes / 60);
 const minutes = totalMinutes % 60;
 if (!hours) return { value: `${minutes}`, unit: 'minutes', mode: 'minutes-only' };
 if (!minutes) return { value: `${hours}h`, unit: '', mode: 'hours-only' };
 return { value: `${hours}h\u2002${minutes}`, unit: 'minutes', mode: 'hours-and-minutes' };
}

function dateInputValue(daysAhead: number) {
 const date = new Date();
 date.setDate(date.getDate() + daysAhead);
 return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function PlanGeneratingScreen({ hasDeadline }: { hasDeadline: boolean }) {
 const reduceMotion = useReducedMotion();
 return <main className="plan-generating-page">
 <section className="plan-generating-layout" role="status" aria-live="polite" aria-labelledby="plan-generating-title">
 <video className="plan-generating-video" aria-hidden="true" autoPlay={!reduceMotion} loop={!reduceMotion} muted playsInline preload="auto" poster="/studynous-plan-generation-start.png">
 <source src="/studynous-plan-intro-loop.mp4" type="video/mp4" />
 </video>
 <div className="plan-generating-copy">
 <span className="plan-generating-kicker"><MapPin size={14} strokeWidth={2.5} aria-hidden="true"/> STUDY ROUTE / 01</span>
 <h1 id="plan-generating-title">{hasDeadline ? <>One deadline.<br/><em>A plan that fits.</em></> : <>Study time.<br/><em>A plan that fits.</em></>}</h1>
 <p>Your time, topics and materials - mapped into a route you can follow.</p>
 </div>
 <div className="plan-generating-status">
 <span className="plan-generating-status-heading"><MapPin size={14} strokeWidth={2.5} aria-hidden="true"/> MAPPING YOUR WEEK</span>
 <div className="plan-generating-status-route" aria-hidden="true">
 <span className="plan-generating-status-stop">GOAL</span>
 <span className="plan-generating-status-stop">TOPICS</span>
 <span className="plan-generating-status-stop">TIME</span>
 <span className="plan-generating-status-stop">ROUTE</span>
 <MapPin className="plan-generating-status-marker" size={16} strokeWidth={2.5}/>
 </div>
 </div>
 </section>
 </main>;
}

function SetupScreen({ go, goBack, onCreated, onPlanCreated }: { go: (r: Route) => void; goBack: () => void; onCreated: () => Promise<AppBootstrap>; onPlanCreated: (created: { goal: Pick<StudyGoalRecord, 'id' | 'title' | 'subject' | 'objective' | 'deadline' | 'minutesPerDay' | 'status'>; topics: TopicRecord[]; sessions: StudySessionRecord[] }) => void }) {
 const [step, setStep] = useState(0); const [files, setFiles] = useState<File[]>([]); const [minutes, setMinutes] = useState(50); const [goal, setGoal] = useState('Understand the topic'); const [title, setTitle] = useState('Study goal'); const [subject, setSubject] = useState(''); const [deadline, setDeadline] = useState(() => dateInputValue(14)); const [includeDeadline, setIncludeDeadline] = useState(true); const [dragging, setDragging] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
 const uploadedMaterials = useRef(new Map<File, string>());
 const deadlineInput = useRef<HTMLInputElement>(null);
 const deadlineBounds = deadlineInputBounds();
 useEffect(() => {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 document.documentElement.scrollTop = 0;
 document.body.scrollTop = 0;
 }, [step]);
 const timeChoices = [
 { label: 'Understand the topic', icon: <BookOpen aria-hidden="true" /> },
 { label: 'Prepare for an exam', icon: <ListChecks aria-hidden="true" /> },
 { label: 'Finish exercises', icon: <Pencil aria-hidden="true" /> },
 { label: 'Review weak points', icon: <BarChart3 aria-hidden="true" /> },
 ];
 const acceptFiles = (list: FileList | null) => { if (!list) return; setFiles(current => [...current, ...Array.from(list).filter(file => !current.some(existing => existing.name === file.name && existing.size === file.size))]); };
 const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => { event.preventDefault(); setDragging(false); acceptFiles(event.dataTransfer.files); };
 const createPlan = async () => {
 setSaving(true);
 setError('');
 try {
 const materialIds: string[] = [];
 for (const file of files) {
 const existingId = uploadedMaterials.current.get(file);
 const result = existingId
 ? await api.post<{ material: { id: string }; processingRequired?: boolean }>(`/api/materials/${existingId}/complete`, {})
 : await api.uploadMaterial(file);
 uploadedMaterials.current.set(file, result.material.id);
 if (result.processingRequired) throw new ApiClientError('GEMINI_NOT_CONFIGURED', 'The file is stored securely, but material analysis needs the Gemini key to be configured.', 503);
 materialIds.push(result.material.id);
 }
 const created = await api.post<{ goal: Pick<StudyGoalRecord, 'id' | 'title' | 'subject' | 'objective' | 'deadline' | 'minutesPerDay' | 'status'>; topics: TopicRecord[]; sessions: StudySessionRecord[] }>('/api/goals', { title: title.trim(), subject: subject.trim(), objective: goal, deadline: includeDeadline ? deadline : null, minutesPerDay: minutes, materialIds });
 onPlanCreated(created);
 // The returned plan is already authoritative. Refresh in the background so a
 // transient bootstrap failure cannot send the student back to the input form.
 void onCreated().catch(() => undefined);
 } catch (cause) {
 setError(explainAccessError(cause));
 } finally {
 setSaving(false);
 }
 };
 if (saving) return <PlanGeneratingScreen hasDeadline={includeDeadline} />;
 const timeCopy = formatAvailableTime(minutes);
 return <Page className={step===1 ? 'time-page' : step===2 ? 'ready-page' : ''}>{step===0&&<CollageLayer variant="upload" />}<div className="subnav"><button className="back" onClick={() => step ? setStep(step-1) : goBack()}><ArrowLeft/>Back</button><div className="stepper">{[0,1,2].map(i=><span key={i} className={i<=step?'active':''}/>)}</div><span className="step-label">{step+1} of 3</span></div>
 <div className="setup-shell"><AnimatePresence mode="wait">
 {step===0 && <motion.section key="materials" {...slideIn} className="setup-panel"><Pill tone="soft"><Upload size={14}/> Study material</Pill><h1>What are we<br/><em>working with?</em></h1><p>Add notes, exercises, screenshots or theory. Materials are optional - you can begin with a goal and subject.</p><label className={`upload-zone ${dragging ? 'is-dragging' : ''}`} onDragEnter={()=>setDragging(true)} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={handleDrop}><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md" onChange={e=>acceptFiles(e.target.files)}/><span className="upload-orb"><Upload/></span><strong>{dragging ? 'Release to add material' : 'Drop your material here'}</strong><span>or choose PDF, DOCX, text, or image files</span></label>
 <div className="file-list">{files.map((f,i)=><motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} key={`${f.name}-${f.size}-${i}`}><span className="file-icon"><FileText/></span><span><strong>{f.name}</strong><small>{f.name.split('.').pop()?.toUpperCase()} | {Math.max(.1,f.size/1024/1024).toFixed(1)} MB</small></span><IconButton label={`Remove ${f.name}`} onClick={()=>setFiles(current=>current.filter((_,x)=>x!==i))}><X size={17}/></IconButton></motion.div>)}</div>
 </motion.section>}
 {step===1 && <motion.section key="time" {...slideIn} className="setup-panel time-panel">
 <img className="time-collage time-collage-notes" src="/collage-web/study-notes-time.png" alt="" aria-hidden="true"/>
 <img className="time-collage time-collage-stopwatch" src="/collage-web/focus-stopwatch.png" alt="" aria-hidden="true"/>
 <Pill tone="soft"><Clock3 size={14}/> Total plan time</Pill>
 <h1>How much time<br/><em>do you have?</em></h1>
 <p>Set the full length of this study session. Your material stays together in one focused workspace.</p>
 <div className={`time-display ${timeCopy.mode}`} aria-label={`${timeCopy.value}${timeCopy.unit ? ` ${timeCopy.unit}` : ''}`}><motion.strong key={minutes} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>{timeCopy.value}</motion.strong></div>
 <input className="range" style={{'--range-fill':`${((minutes-20)/220)*100}%`} as CSSProperties} type="range" min="20" max="240" step="5" value={minutes} onChange={e=>setMinutes(+e.target.value)}/>
 <div className="range-labels"><span>20m</span><span>4h</span></div>
 <div className="choice-grid time-choice-grid">{timeChoices.map(choice=><ChoiceCard selected={goal===choice.label} onClick={()=>setGoal(choice.label)} key={choice.label}><span className="choice-label">{choice.label}</span>{choice.icon}</ChoiceCard>)}</div>
 <div className="study-goal-fields"><label>Goal title<input value={title} maxLength={180} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Physics exam"/></label><label>Subject<input value={subject} maxLength={120} onChange={e=>setSubject(e.target.value)} placeholder="e.g. Physics"/></label><label>Deadline (optional)<input ref={deadlineInput} type="date" required={includeDeadline} min={deadlineBounds.min} max={deadlineBounds.max} value={deadline} onChange={e=>{ setDeadline(e.target.value); setIncludeDeadline(!!e.target.value); }}/></label></div>
 <button type="button" className="setup-no-deadline" onClick={() => { setDeadline(''); setIncludeDeadline(false); setStep(2); }}>I just want to study <span>No deadline needed</span><ArrowRight aria-hidden="true"/></button>
 <PrimaryButton className="time-continue" onClick={() => { if (includeDeadline && !deadlineInput.current?.reportValidity()) return; setStep(2); }}>Shape my session <ArrowRight/></PrimaryButton>
 </motion.section>}
 {step===2 && <motion.section key="ready" {...slideIn} className="setup-panel ready-panel ready-reference">
 <img className="ready-input-collage" src="/collage-web/goal-keep-showing-up.png" alt="" aria-hidden="true" decoding="async"/>
 <div className="ready-copy"><h1>Your<br/>inputs are<br/><em>clear.</em></h1><span className="ready-title-mark" aria-hidden="true"/><p>{includeDeadline ? `StudyNous will keep your material and topic map together in one ${minutes}-minute session for ${subject.trim() || 'your subject'}, ahead of ${deadline}.` : `StudyNous will keep your material and topic map together in one flexible ${minutes}-minute session for ${subject.trim() || 'your subject'}.`}</p></div>
 <section className="ready-study-card" aria-label="Study time summary"><img className="ready-study-paper" src="/collage-web/torn-study-paper.png" alt="" aria-hidden="true"/><h2>STUDY TIME</h2><span className="ready-study-mark" aria-hidden="true"/><div className="ready-study-grid"><div><FileText/><b>{files.length}</b><small>Materials</small></div><div><Clock3/><b>{minutes}m</b><small>Total time</small></div><div className="goal-metric"><Target/><small>{goal}</small></div></div></section>
 <div className="ready-inline-action">{error && <p className="setup-error" role="alert">{error}</p>}<PrimaryButton disabled={saving} onClick={() => void createPlan()}>{saving ? 'Building your plan...' : 'Generate my plan'} <WandSparkles/></PrimaryButton><small className="ready-privacy"><LockKeyhole/> Materials stay private in your StudyNous library.</small></div>
 </motion.section>}
 </AnimatePresence></div>{step===0 && <SetupActionPortal><PrimaryButton onClick={() => setStep(1)}>Continue <ArrowRight/></PrimaryButton></SetupActionPortal>}</Page>;
}
const slideIn = { initial:{opacity:0,x:22,filter:'blur(6px)'}, animate:{opacity:1,x:0,filter:'blur(0px)'}, exit:{opacity:0,x:-18,filter:'blur(4px)'}, transition:{duration:.42,ease:[.16,1,.3,1] as const} };

function PlanScreen({ go, tasks }: { go:(r:Route)=>void; tasks:Task[] }) {
 return <Page><div className="subnav"><button className="back" onClick={()=>go('setup')}><ArrowLeft/>Adjust</button><Pill tone="success"><Check size={14}/> Plan ready</Pill><span/></div><div className="plan-layout"><section className="plan-intro"><Orb compact/><Pill tone="soft"><Sparkles size={14}/> Built from your material</Pill><h1>Here's your clearest<br/><em>way through.</em></h1><p>The order alternates understanding and retrieval, then finishes with the weakest concepts.</p><div className="plan-metrics"><div><strong>50</strong><span>minutes</span></div><div><strong>4</strong><span>focus blocks</span></div><div><strong>1</strong><span>guided break</span></div></div><PrimaryButton onClick={()=>go('session')}><Play fill="currentColor"/> Start session</PrimaryButton></section><section className="timeline">{tasks.map((t,i)=><motion.div className="timeline-row" key={t.id} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.14+i*.08,ease:[.16,1,.3,1]}}><div className="timeline-line"><span style={{background:t.accent}}>{i+1}</span>{i<tasks.length-1&&<i/>}</div><div className="glass-card timeline-card"><div><small>{t.minutes} min | {i===2?'checkpoint':'focus block'}</small><h3>{t.title}</h3><p>{t.detail}</p></div>{i===2?<Target/>:<BookOpen/>}</div></motion.div>)}</section></div></Page>
}

function SessionScreen({ go, goBack, tasks, setTasks }: { go:(r:Route)=>void;goBack:()=>void;tasks:Task[];setTasks:React.Dispatch<React.SetStateAction<Task[]>> }) {
 const [seconds,setSeconds]=useState(16*60); const [running,setRunning]=useState(false); const [tab,setTab]=useState<'plan'|'coach'>('plan'); const [breakOpen,setBreakOpen]=useState(false); const [message,setMessage]=useState(''); const [confidence,setConfidence]=useState(''); const [chat,setChat]=useState([{who:'ai',text:"I'm here when you get stuck. I'll start with a hint so the thinking stays yours."}]);
 useEffect(()=>{if(!running)return;const id=setInterval(()=>setSeconds(s=>Math.max(0,s-1)),1000);return()=>clearInterval(id)},[running]);
 const current=tasks.find(t=>!t.done)??tasks[tasks.length-1]; const mm=String(Math.floor(seconds/60)).padStart(2,'0'),ss=String(seconds%60).padStart(2,'0');
 const send=()=>{if(!message.trim())return;setChat(c=>[...c,{who:'me',text:message},{who:'ai',text:'Start by naming what the cell needs to achieve here. Which structure has a job that matches that need?'}]);setMessage('')};
 return <Page><div className="session-top"><button className="back" onClick={goBack}><X/>End</button><span className="session-status"><i/> Session in progress</span><button className="ghost" onClick={()=>setBreakOpen(true)}><CirclePause/> Take a break</button></div><div className="session-layout"><aside className="session-rail"><span className="control-kicker">Focus state</span><div className="timer-orbit"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><motion.circle cx="60" cy="60" r="52" animate={{strokeDashoffset:327*(1-seconds/(16*60))}}/></svg><div><strong>{mm}:{ss}</strong><span>focus block</span></div></div><button className="timer-toggle" onClick={()=>setRunning(!running)}>{running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{running?'Pause':'Begin focus'}</button><span className="control-kicker tools-kicker">Study tools</span><div className="sound-mini"><div><Volume2/><span><strong>Soft blue</strong><small>focus sound</small></span></div><button aria-label="Toggle focus sound"><Music2/></button></div><div className="session-tabs"><button className={tab==='plan'?'active':''} onClick={()=>setTab('plan')}><ListChecks/>Plan</button><button className={tab==='coach'?'active':''} onClick={()=>setTab('coach')}><MessageCircle/>Coach</button></div></aside><section className="workspace"><AnimatePresence mode="wait">{tab==='plan'?<motion.div key="plan" {...slideIn}><span className="eyebrow">Now focusing</span><h1>{current.title}</h1><p className="lead">{current.detail}</p><div className="material-canvas"><div className="canvas-top"><span><FileText/> Biology - Cell Systems</span><button className="icon-button canvas-more" aria-label="More material actions"><MoreHorizontal/></button></div><div className="note-preview"><Pill tone="soft">Cell membrane</Pill><h2>A boundary that makes decisions.</h2><p>The membrane is selectively permeable: it regulates the movement of substances into and out of the cell, helping preserve a stable internal environment.</p><div className="concept-map"><span>Environment</span><i/><strong>Cell membrane</strong><i/><span>Cell interior</span></div><div className="note-callout"><Sparkles/><span><strong>Think before revealing</strong>What would happen if every substance could pass through freely?</span></div></div></div><div className="confidence-response"><div><span className="eyebrow">Your response</span><p>Choose the signal that matches your understanding.</p></div><div className="segmented-choice-row"><SegmentedChoice label="Not yet" selected={confidence==='not-yet'} onClick={()=>setConfidence('not-yet')}/><SegmentedChoice label="Getting there" selected={confidence==='getting-there'} onClick={()=>setConfidence('getting-there')}/><SegmentedChoice label="Got it" selected={confidence==='got-it'} onClick={()=>setConfidence('got-it')}/></div></div><div className="workspace-actions"><SecondaryButton onClick={()=>setTab('coach')}><MessageCircle/> I'm stuck</SecondaryButton><PrimaryButton onClick={()=>setTasks(ts=>ts.map(x=>x.id===current.id?{...x,done:true}:x))}><Check/> Mark complete</PrimaryButton></div><div className="mini-tasks">{tasks.map((t,i)=><button key={t.id} className={t.done?'done':''} onClick={()=>setTasks(ts=>ts.map(x=>x.id===t.id?{...x,done:!x.done}:x))}><span>{t.done?<Check/>:i+1}</span><b>{t.title}</b><small>{t.minutes}m</small></button>)}</div></motion.div>:<motion.div key="coach" {...slideIn} className="coach"><Pill tone="soft"><Brain size={14}/> Socratic coach</Pill><h1>Let's work it out<br/><em>together.</em></h1><div className="chat-feed">{chat.map((m,i)=><motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} key={i} className={m.who}>{m.text}</motion.div>)}</div><div className="prompt-chips"><button onClick={()=>setMessage('Give me a first hint')}>Give me a first hint</button><button onClick={()=>setMessage('Check my reasoning')}>Check my reasoning</button><button onClick={()=>setMessage('Explain it differently')}>Explain it differently</button></div><div className="chat-box"><textarea aria-label="Message your StudyNous coach" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Show me where your thinking got stuck..." onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button aria-label="Send" onClick={send}><Send/></button></div></motion.div>}</AnimatePresence></section><aside className="session-tools"><span className="eyebrow">Session tools</span><button onClick={()=>go('quiz')}><span className="tool-icon peach"><Target/></span><span><strong>Quick quiz</strong><small>Test this material</small></span><ArrowRight/></button><button onClick={()=>go('cards')}><span className="tool-icon aqua"><RotateCcw/></span><span><strong>Flashcards</strong><small>Recall key ideas</small></span><ArrowRight/></button><div className="progress-ring"><strong>{Math.round(tasks.filter(t=>t.done).length/tasks.length*100)}%</strong><span>session progress</span></div></aside></div>
 <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page>;
}

function PlanBoardScreen({ go, goBack, tasks, onStart }: { go:(r:Route)=>void; goBack:()=>void; tasks:Task[]; onStart:(id:string)=>Promise<void> }) {
 const reduceMotion = useReducedMotion();
 const questIcons = [<BookOpen/>, <MessageCircle/>, <Target/>, <FileText/>];
 const totalMinutes = tasks.reduce((total, task) => total + task.minutes, 0);
 const nextTask = tasks.find((task) => task.status === 'planned' || task.status === 'in_progress');
 const [startError, setStartError] = useState('');
 const [starting, setStarting] = useState(false);
 const start = async (id: string) => {
 if (starting) return;
 setStarting(true); setStartError('');
 try { await onStart(id); } catch (cause) { setStartError(explainAccessError(cause)); }
 finally { setStarting(false); }
 };
 return <><Page className="plan-result-page">
  <div className="subnav plan-result-subnav"><button className="back" onClick={goBack}><ArrowLeft/>Back</button><div className="plan-result-steps" aria-hidden="true"><span/><span/><span/><span/></div><span className="step-label">{tasks.length} {tasks.length === 1 ? 'session' : 'sessions'}</span></div>
 <section className="plan-result-hero" aria-labelledby="plan-result-title">
  <div className="plan-result-copy"><h1 id="plan-result-title">{tasks.length ? <>Your plan<br/><em>is ready.</em></> : <>Your plan<br/><em>starts here.</em></>}</h1><p>{tasks.length ? `${tasks.length} focused ${tasks.length === 1 ? 'study session' : 'study sessions'} | ${totalMinutes} minutes total.` : <>Choose a goal and deadline<br/>to build your study path.</>}</p></div>
 <img className="plan-result-collage" src="/collage-web/plan-space-collage.png" width="1374" height="1145" decoding="async" alt="Space-themed study collage with an astronaut, planets and handwritten learning notes"/>
 </section>
 <section className="plan-result-board" aria-label="Your study plan">
 {tasks.length ? <div className="plan-result-grid">
 {tasks.map((t,i)=><motion.button type="button" disabled={starting || ['completed','cancelled'].includes(t.status)} className={`plan-note plan-note-${i%4+1}`} key={t.id} onClick={()=>void start(t.id)} whileHover={reduceMotion?undefined:{y:-5,rotate:0,scale:1.015}} whileTap={reduceMotion?{opacity:.86}:{scale:.985}} aria-label={`Start ${t.title}`}>
 <span className={`plan-note-fastener fastener-${i%4+1}`} aria-hidden="true"/>
 <span className="plan-note-head"><span className="plan-note-number">{String(i+1).padStart(2,'0')}</span><span className="plan-note-icon" aria-hidden="true">{questIcons[i%questIcons.length]}</span></span>
 <span className="plan-note-kind">{t.kind} | {t.minutes} min</span>
  <strong>{t.title}</strong><span className="plan-note-detail">{t.detail}</span><span className="plan-note-link">{t.status === 'in_progress' ? 'Continue this session' : t.status === 'completed' ? 'Completed' : 'Start this session'} <ArrowRight/></span>
 </motion.button>)}
 </div> : <div className="plan-result-empty"><span>No study blocks yet</span><p>Your sessions will appear here after you create a goal.</p></div>}
 </section>

  </Page><SetupActionPortal className="plan-start-portal">{startError && <span role="alert">{startError}</span>}<button type="button" disabled={starting || (!!tasks.length && !nextTask)} className="plan-result-start" onClick={()=>nextTask ? void start(nextTask.id) : tasks.length ? undefined : go('setup')}>{tasks.length ? nextTask ? 'Start session' : 'Plan complete' : 'Create a plan'} <ArrowRight aria-hidden="true"/></button></SetupActionPortal></>;
}

function CentralTabs({ go, active }: { go:(r:Route)=>void; active:'chat'|'cards'|'quiz' }) {
 return <div className="central-reference-tabs" role="tablist" aria-label="Study Central tools">
 <button role="tab" aria-selected={active==='chat'} className={active==='chat'?'active':''} onClick={()=>go('session')}><MessageCircle/>Chat</button>
 <button role="tab" aria-selected={active==='cards'} className={active==='cards'?'active':''} onClick={()=>go('cards')}><RotateCcw/>Flashcards</button>
 <button role="tab" aria-selected={active==='quiz'} className={active==='quiz'?'active':''} onClick={()=>go('quiz')}><Target/>Quiz</button>
 </div>;
}

function StudyReferenceHeader({ go, goBack, active, onBreak, flashcards = false, collage = true }: { go:(r:Route)=>void; goBack:()=>void; active:'chat'|'cards'|'quiz'; onBreak:()=>void; flashcards?:boolean; collage?:boolean }) {
 return <>
 <div className="central-reference-top"><button className="reference-back" onClick={goBack}><ArrowLeft/> Back</button><div className="reference-progress-lines" aria-label="Study Central step 3 of 3"><i/><i/><i/><i/></div></div>
 <div className="central-reference-heading">
 {createPortal(<button className="reference-break reference-break-floating" onClick={onBreak}><CirclePause/> Take a break</button>,document.body)}
 {!flashcards&&collage&&<div className="central-collage-wrap" aria-hidden="true">
 <img className="central-reference-collage" src="/collage-web/study-central-botanical-collage.png" alt=""/>

 </div>}
 </div>
 <CentralTabs go={go} active={active}/>
 </>;
}

function LegacyStudyCentralScreen({ go, goBack, timerSeconds, timerDurationSeconds, timerRunning, onToggleTimer, onResetTimer }: { go:(r:Route)=>void;goBack:()=>void;timerSeconds:number; timerDurationSeconds:number; timerRunning:boolean; onToggleTimer:()=>void; onResetTimer:()=>void }) {
 const [breakOpen,setBreakOpen]=useState(false); const [message,setMessage]=useState(''); const [chat,setChat]=useState([{who:'ai',text:"That's a great question. Let's think it through together. What do you already know about this topic? Try walking me through your understanding, and I'll help you build from there."},{who:'me',text:"I know that cells have a nucleus and mitochondria, but I'm not sure how they work together."},{who:'ai',text:"Great start! Can you tell me what each of those parts does individually? We'll then explore how they work together."}]);
 const feedRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{const feed=feedRef.current;if(feed)feed.scrollTop=feed.scrollHeight},[chat]);
 const mm=String(Math.floor(timerSeconds/60)).padStart(2,'0'),ss=String(timerSeconds%60).padStart(2,'0');
 const send=()=>{if(!message.trim())return;setChat(c=>[...c,{who:'me',text:message},{who:'ai',text:'Start by naming what the cell needs to achieve here. Which structure has a job that matches that need?'}]);setMessage('')};
 return <Page className="reference-page">
 <StudyReferenceHeader go={go} goBack={goBack} active="chat" onBreak={()=>setBreakOpen(true)}/>
 <section className="central-chat-reference">
 <div ref={feedRef} className="central-chat-reference-feed" role="log" aria-live="polite" aria-label="Conversation with StudyNous coach">{chat.map((m,i)=><motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} key={i} className={`reference-message ${m.who}`}>
 {m.who==='ai'?<span className="coach-message-icon"><Brain/></span>:<span className="user-message-mark profile-message-avatar"><img src={avatarSourceFor(readProfileIdentity().avatarId)} alt=""/></span>}
 <span className="message-label">{m.who==='ai'?'Study coach':'You'}</span>
 <span className="reference-message-sheet"><span className="message-copy">{m.text}</span>{m.who==='me'&&<time>10:24 AM</time>}</span>
 </motion.div>)}</div>
 <div className="reference-composer"><textarea aria-label="Message your StudyNous coach" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Ask your StudyNous coach..." onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button aria-label="Send message" onClick={send}><Send/></button></div>

 </section>
 <section className="central-reference-utilities"><button className="reference-utility focus-sound" onClick={()=>go('sounds')}><Headphones/><span><strong>Focus sounds</strong></span><ArrowRight/></button><div className={`reference-utility active-session ${timerRunning?'is-running':''}`}><div className="active-session-ring" style={{'--timer-progress':`${Math.max(0,Math.min(100,100-(timerSeconds/timerDurationSeconds)*100))}%`} as CSSProperties} role="timer" aria-label={`${mm} minutes ${ss} seconds remaining`}><span>{mm}:{ss}</span></div><span><small>Current study block</small><strong>Active session</strong><em>{timerSeconds===0?'Block complete':timerRunning?'Focus is running':'Ready'}</em></span><div className="timer-controls"><button type="button" className="reference-timer-toggle" onClick={onToggleTimer} aria-label={timerRunning?'Pause study timer':'Start study timer'}>{timerRunning?<Pause/>:<Play/>}</button><button type="button" className="reference-timer-reset" onClick={onResetTimer} aria-label="Reset study timer" title="Reset timer"><TimerReset/></button></div></div></section>
 <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence>
 </Page>;
}

function StudyCentralScreen({ go, goBack, bootstrap, tasks, setTasks, refresh, focusError, soundName, focusTimerLabel, timerCanFinish, timerSeconds, timerDurationSeconds, timerRunning, onToggleTimer, onResetTimer, selectedStudySessionId, onOpenStudySession, onStartSession, onClearSelectedStudySession, onDeleteStudySession, onRequestBreak, onDismissFocusError, manualBreakCount, manualBreakLimit, displayName, profileAvatarSrc }: { go: (r: Route) => void; goBack: () => void; bootstrap: AppBootstrap; tasks: Task[]; setTasks: React.Dispatch<React.SetStateAction<Task[]>>; refresh: () => Promise<AppBootstrap>; focusError: string; soundName: string; focusTimerLabel: string; timerCanFinish: boolean; timerSeconds: number; timerDurationSeconds: number; timerRunning: boolean; onToggleTimer: () => void; onResetTimer: () => void; selectedStudySessionId: string | null; onOpenStudySession: (id: string) => void; onStartSession: (id: string) => Promise<void>; onClearSelectedStudySession: () => void; onDeleteStudySession: (id: string) => Promise<void>; onRequestBreak: () => void; onDismissFocusError: () => void; manualBreakCount: number; manualBreakLimit: number; displayName: string; profileAvatarSrc: string }) {
 type Mode = 'socratic' | 'productive';
 type Panel = 'chat' | 'steps';
 type Message = { who: 'ai' | 'me'; text: string; sources?: Array<{ title: string; uri: string }> };
 type SavedChat = StudyChatEntry;
 const reduceMotion = useReducedMotion();
 const fullscreen = useBrowserFullscreen();
 const [mode, setMode] = useState<Mode>(() => {
 try {
 const pendingMode = window.sessionStorage.getItem(pendingStudyChatModeStorageKey);
 window.sessionStorage.removeItem(pendingStudyChatModeStorageKey);
 return pendingMode === 'productive' || pendingMode === 'socratic' ? pendingMode : 'socratic';
 } catch { return 'socratic'; }
 });
 const [panel, setPanel] = useState<Panel>('chat');
 const [planStepContextId, setPlanStepContextId] = useState<string | null>(null);
 const [threadId, setThreadId] = useState<string | null>(null);
 const [chat, setChat] = useState<Message[]>([]);
 const [chatHistory, setChatHistory] = useState<SavedChat[]>([]);
 const [threadMaterials, setThreadMaterials] = useState<MaterialRecord[]>([]);
 const [pendingAttachments, setPendingAttachments] = useState<MaterialRecord[]>([]);
 const [uploadingFile, setUploadingFile] = useState('');
 const [message, setMessage] = useState('');
 const [sending, setSending] = useState(false);
 const [error, setError] = useState('');
 const [openSessionBrowserAtStart] = useState(() => {
 try { return window.sessionStorage.getItem(pendingSessionBrowserStorageKey) === 'true'; }
 catch { return false; }
 });
 const [sidebarOpen, setSidebarOpen] = useState(openSessionBrowserAtStart);
 useEffect(() => {
 if (!openSessionBrowserAtStart) return;
 try { window.sessionStorage.removeItem(pendingSessionBrowserStorageKey); } catch { /* Ignore unavailable tab storage. */ }
 }, [openSessionBrowserAtStart]);
 const feedRef = useRef<HTMLDivElement>(null);
 const messageInputRef = useRef<HTMLTextAreaElement>(null);
 const menuButtonRef = useRef<HTMLButtonElement>(null);
 const sidebarCloseRef = useRef<HTMLButtonElement>(null);
 const sidebarRef = useRef<HTMLElement>(null);
 const chatFileInputRef = useRef<HTMLInputElement>(null);
 const historyRef = useRef(chatHistory);
 const selectedStudySession = bootstrap.sessions.find((session) => session.id === selectedStudySessionId);
 const activeTask = selectedStudySession?.status === 'in_progress'
 ? tasks.find((task) => task.id === selectedStudySession.id)
 : undefined;
 const chatSessionId = selectedStudySession?.id ?? null;
 const activeGoal = selectedStudySession?.goalId
  ? bootstrap.goals.find((goal) => goal.id === selectedStudySession.goalId)
  : selectedStudySession ? undefined : bootstrap.goals.find((goal) => goal.id === latestActiveGoalId(bootstrap.goals));
 const chatSessions = bootstrap.sessions.filter((session) => session.status !== 'cancelled');
 const selectStudySession = (id: string) => {
 if (id === selectedStudySessionId || sending || uploadingFile) return;
 setThreadId(null);
 setChat([]);
 setThreadMaterials([]);
 setPendingAttachments([]);
 setPlanStepContextId(null);
 setChatHistory([]);
 historyRef.current = [];
 setMessage('');
 setError('');
 onDismissFocusError();
 onOpenStudySession(id);
 };
 const storageKey = useCallback((chatMode: Mode) => studyThreadStorageKey(chatMode, chatSessionId), [chatSessionId]);
 const persistHistory = useCallback((next: SavedChat[]) => {
 historyRef.current = next;
 setChatHistory(next);
 }, []);
 useEffect(() => {
 let mounted = true;
 setChatHistory([]);
 historyRef.current = [];
 if (!chatSessionId) return () => { mounted = false; };
 api.get<{ threads: SavedChat[] }>(`/api/chat/threads?studySessionId=${encodeURIComponent(chatSessionId)}`)
 .then(({ threads }) => { if (mounted) persistHistory(threads); })
 .catch((cause: unknown) => { if (mounted) setError(explainAccessError(cause)); });
 return () => { mounted = false; };
 }, [chatSessionId, persistHistory]);
 useEffect(() => {
 const savedId = chatSessionId ? window.sessionStorage.getItem(storageKey(mode)) : null;
 setThreadId(savedId);
 setError('');
 if (!savedId) { setChat([]); setThreadMaterials([]); setPendingAttachments([]); return; }
 setChat([]);
 setThreadMaterials([]);
 setPendingAttachments([]);
 let mounted = true;
 api.get<{ thread: { id: string; mode: Mode; studySessionId?: string | null }; messages: Array<{ role: 'user' | 'assistant'; content: string }>; materials?: MaterialRecord[] }>(`/api/chat/threads/${savedId}?studySessionId=${encodeURIComponent(chatSessionId!)}`)
 .then((saved) => {
 if (!mounted) return;
 if ((saved.thread.studySessionId ?? null) !== chatSessionId) throw new ApiClientError('THREAD_SESSION_MISMATCH', 'This conversation belongs to a different study session.', 409);
 setChat(saved.messages.map((item) => ({ who: item.role === 'assistant' ? 'ai' : 'me', text: item.content })));
 setThreadMaterials(saved.materials ?? []);
 setPendingAttachments([]);
 if (!historyRef.current.some((item) => item.id === savedId)) {
 const title = saved.messages.find((item) => item.role === 'user')?.content.trim().slice(0, 72) || 'Study conversation';
 persistHistory([{ id: savedId, title, mode, studySessionId: chatSessionId, updatedAt: new Date().toISOString() }, ...historyRef.current].slice(0, 100));
 }
 })
 .catch((cause: unknown) => { if (mounted) { setChat([]); setThreadMaterials([]); setThreadId(null); window.sessionStorage.removeItem(storageKey(mode)); setError(explainAccessError(cause)); } });
 return () => { mounted = false; };
 }, [mode, persistHistory, storageKey, chatSessionId]);
 useEffect(() => {
 if (!sidebarOpen) return;
 sidebarCloseRef.current?.focus();
 const onKeyDown = (event: KeyboardEvent) => {
 if (event.key === 'Escape') { setSidebarOpen(false); return; }
 if (event.key !== 'Tab') return;
 const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],textarea,input,[tabindex]:not([tabindex="-1"])');
 if (!focusable?.length) return;
 const first = focusable[0];
 const last = focusable[focusable.length - 1];
 if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
 else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
 };
 window.addEventListener('keydown', onKeyDown);
 return () => {
 window.removeEventListener('keydown', onKeyDown);
 menuButtonRef.current?.focus();
 };
 }, [sidebarOpen]);
 useEffect(() => {
 const feed = feedRef.current;
 if (!feed) return;
 requestAnimationFrame(() => feed.scrollTo({ top: feed.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' }));
 }, [chat, sending, reduceMotion]);
 useEffect(() => {
 const input = messageInputRef.current;
 if (!input) return;
 const resizeInput = () => {
 input.style.height = 'auto';
 const maxHeight = Math.min(120, Number.parseFloat(window.getComputedStyle(input).maxHeight) || 120);
 const contentHeight = input.scrollHeight;
 input.style.height = `${Math.min(contentHeight, maxHeight)}px`;
 input.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
 };
 resizeInput();
 window.addEventListener('resize', resizeInput);
 return () => window.removeEventListener('resize', resizeInput);
 }, [message]);
 const mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
 const ss = String(timerSeconds % 60).padStart(2, '0');
 const uploadChatFiles = async (files: FileList | null) => {
 if (!files?.length || uploadingFile) return;
 const capacity = Math.max(0, 5 - threadMaterials.length - pendingAttachments.length);
 const selected = Array.from(files).slice(0, capacity);
 if (!selected.length) { setError('A chat can use up to five attached files.'); return; }
 setError('');
 for (const file of selected) {
 setUploadingFile(file.name);
 try {
 const result = await api.uploadMaterial(file);
 if (result.material.status !== 'ready') throw new Error('StudyNous could not finish analyzing this file.');
 setPendingAttachments((current) => [...current, result.material]);
 } catch (cause) {
 setError(explainAccessError(cause));
 break;
 } finally {
 setUploadingFile('');
 }
 }
 };
 const startNewChat = () => {
 window.sessionStorage.removeItem(storageKey('socratic'));
 window.sessionStorage.removeItem(storageKey('productive'));
 setSidebarOpen(false);
 setMode('socratic');
 setPanel('chat');
 setPlanStepContextId(null);
 setThreadId(null);
 setChat([]);
 setThreadMaterials([]);
 setPendingAttachments([]);
 setMessage('');
 setError('');
 };
 const startNewSession = () => {
 window.sessionStorage.removeItem(storageKey('socratic'));
 window.sessionStorage.removeItem(storageKey('productive'));
 window.sessionStorage.setItem(pendingStudyChatModeStorageKey, 'socratic');
 onClearSelectedStudySession();
 setSidebarOpen(false);
 go('setup');
 };
 const openSavedChat = async (savedChat: SavedChat) => {
 if (sending || uploadingFile) return;
 setSidebarOpen(false);
 setPanel('chat');
 setPlanStepContextId(null);
 setMessage('');
 setError('');
 try {
 const saved = await api.get<{ thread: { id: string; mode: Mode; studySessionId?: string | null }; messages: Array<{ role: 'user' | 'assistant'; content: string }>; materials?: MaterialRecord[] }>(`/api/chat/threads/${savedChat.id}?studySessionId=${encodeURIComponent(savedChat.studySessionId ?? '')}`);
 const sessionId = saved.thread.studySessionId;
 if (!sessionId) throw new ApiClientError('THREAD_SESSION_MISMATCH', 'This conversation has no study session and cannot be opened here.', 409);
 selectStudySession(sessionId);
 window.sessionStorage.setItem(studyThreadStorageKey(savedChat.mode, sessionId), savedChat.id);
 setThreadId(savedChat.id);
 setChat(saved.messages.map((item) => ({ who: item.role === 'assistant' ? 'ai' : 'me', text: item.content })));
 setThreadMaterials(saved.materials ?? []);
 setPendingAttachments([]);
 if (mode !== savedChat.mode) setMode(savedChat.mode);
 } catch (cause) { setChat([]); setError(explainAccessError(cause)); }
 };
 const removeSavedChat = async (savedChat: SavedChat) => {
 if (sending || uploadingFile) return;
 await api.delete(`/api/chat/threads/${savedChat.id}?studySessionId=${encodeURIComponent(savedChat.studySessionId ?? '')}`);
 persistHistory(historyRef.current.filter((item) => item.id !== savedChat.id));
 for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
 const key = window.sessionStorage.key(index);
 if (key?.startsWith('studynous:thread:') && window.sessionStorage.getItem(key) === savedChat.id) window.sessionStorage.removeItem(key);
 }
 if (threadId === savedChat.id) { setThreadId(null); setChat([]); setThreadMaterials([]); setPendingAttachments([]); setMessage(''); }
 };
 const send = async (suggestedMessage?: string) => {
 const clean = (suggestedMessage ?? message).trim();
 if (!clean || sending) return;
 const requestSessionId = chatSessionId;
 const requestMode = mode;
 const requestThreadId = threadId;
 const requestAttachments = pendingAttachments;
 const requestPlanStepId = planStepContextId;
 if (!requestSessionId) { setError('Choose a study session before starting a chat.'); return; }
 setMessage('');
 setError('');
 setChat((current) => [...current, { who: 'me', text: clean }]);
 setSending(true);
 try {
 const result = await api.post<{ threadId: string; reply: { content: string } }>('/api/ai/chat', {
 threadId: requestThreadId ?? undefined,
 message: clean,
 mode: requestMode,
  studySessionId: requestSessionId,
  planStepId: requestPlanStepId ?? undefined,
 materialIds: requestAttachments.map((material) => material.id),
 displayName,
 });
 window.sessionStorage.setItem(studyThreadStorageKey(requestMode, requestSessionId), result.threadId);
 if (chatSessionId !== requestSessionId || mode !== requestMode) return;
 setThreadId(result.threadId);
 setThreadMaterials((current) => [...current, ...requestAttachments.filter((material) => !current.some((existing) => existing.id === material.id))]);
 setPendingAttachments([]);
 const existing = historyRef.current.find((item) => item.id === result.threadId);
 const nextHistory: SavedChat[] = [{ id: result.threadId, title: existing?.title ?? clean.slice(0, 72), mode: requestMode, studySessionId: requestSessionId, updatedAt: new Date().toISOString() }, ...historyRef.current.filter((item) => item.id !== result.threadId)].slice(0, 100);
 persistHistory(nextHistory);
 setChat((current) => [...current, { who: 'ai', text: result.reply.content }]);
 } catch (cause) {
 if (chatSessionId === requestSessionId && mode === requestMode) setError(explainAccessError(cause));
 } finally {
 setSending(false);
 }
 };
 const completeTask = async () => {
 if (!activeTask) return;
 try {
 await api.post(`/api/study-sessions/${activeTask.id}/complete`, { actualMinutes: activeTask.minutes });
 const data = await refresh();
 setTasks(sessionsToTasks(data.sessions, data.topics));
 } catch (cause) { setError(explainAccessError(cause)); }
 };
 return <Page className="reference-page">
 <div className="study-central-shell">
 <header className="study-central-topbar">
 <button ref={menuButtonRef} type="button" className="study-central-menu-button" aria-label={sidebarOpen ? 'Close Study Central sidebar' : 'Open Study Central sidebar'} aria-expanded={sidebarOpen} aria-controls="study-central-sidebar" onClick={() => setSidebarOpen((open) => !open)}><Menu/></button>
 <div className="study-central-heading"><span>Study Central</span><strong>{panel === 'steps' ? 'Plan Steps' : mode === 'socratic' ? 'Socratic coach' : 'Study chat'}</strong></div>
 <div className="study-central-header-actions"><span className="break-counter">Breaks {manualBreakCount}/{manualBreakLimit}</span><button type="button" className="study-central-break-button" disabled={manualBreakCount >= manualBreakLimit} onClick={onRequestBreak}><CirclePause/><span>Take a break</span></button><button type="button" className="study-central-fullscreen-button" onClick={() => void fullscreen.toggle()} aria-label={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'} title={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'}>{fullscreen.active ? <Minimize2/> : <Maximize2/>}</button></div>
 </header>
 <div className="study-central-workspace">
 <div className="study-central-mode-switch chat-mode-switch" role="group" aria-label="Study Central view"><button type="button" disabled={sending} aria-pressed={panel === 'chat'} onClick={() => { setPanel('chat'); setMode('socratic'); setError(''); }}>Socratic coach</button><button type="button" aria-pressed={panel === 'steps'} onClick={() => { setPanel('steps'); setError(''); }}>Plan Steps</button></div>
 {panel === 'steps' ? <PlanStepsPanel goal={activeGoal} sessions={bootstrap.sessions} onStartSession={onStartSession} onUseInChat={(step) => { if (step.sourceSessionId !== selectedStudySessionId) onOpenStudySession(step.sourceSessionId); setPlanStepContextId(step.id); setMode('socratic'); setPanel('chat'); setError(''); }} /> : <>
 {(focusError || activeTask || selectedStudySession) && <div className="study-central-context">
 {focusError && <div className="study-central-inline-error" role="alert"><span>{focusError}</span><button type="button" onClick={onDismissFocusError} aria-label="Dismiss focus timer message"><X/></button></div>}
 {activeTask && <div className="current-study-task"><span><small>{selectedStudySessionId === activeTask.id ? `${studySessionStatusLabels[activeTask.status]} | ${activeTask.minutes} min` : `UP NEXT - ${activeTask.minutes} MIN`}</small><strong>{activeTask.title}</strong></span>{selectedStudySessionId === activeTask.id ? <span className="study-central-session-actions"><button type="button" onClick={() => void completeTask()} aria-label="Mark study task complete"><Check/></button><button type="button" onClick={onClearSelectedStudySession} aria-label="Clear selected study session"><X/></button></span> : <button type="button" onClick={() => void completeTask()} aria-label="Mark study task complete"><Check/></button>}</div>}
 {selectedStudySession && !activeTask && <div className="current-study-task selected-study-session"><span><small>{studySessionStatusLabels[selectedStudySession.status]} | {selectedStudySession.estimatedMinutes} min</small><strong>{selectedStudySession.title}</strong></span><button type="button" onClick={onClearSelectedStudySession} aria-label="Clear selected study session"><X/></button></div>}
 </div>}
 <section className="study-central-chat">
 <div ref={feedRef} className="study-central-feed central-chat-reference-feed" role="log" aria-live="polite" aria-label="Conversation with StudyNous coach">
 {!chat.length && <motion.div className="study-central-welcome" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: .42, ease: [.22, 1, .36, 1] }}>
 <button type="button" className="study-central-welcome-action" aria-label={mode === 'productive' ? 'Get an explanation for this study session' : 'Begin Socratic guidance for this study session'} disabled={!chatSessionId || sending || !!uploadingFile} onClick={() => void send(mode === 'productive' ? 'Explain the key idea from this study session with a concise overview and one useful example.' : 'Can you guide me through this study session with one question at a time? Start by asking what I already know.')}>
 <img className="study-central-welcome-portrait" src="/collage-web/socrates-coach-cutout.png" alt="" aria-hidden="true"/>
 <span className="study-central-welcome-action-mark" aria-hidden="true"><ArrowRight/></span>
 </button>
 </motion.div>}
 {chat.map((item, index) => <motion.div initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: .34, ease: [.22, 1, .36, 1] }} key={`${index}-${item.who}`} className={`reference-message ${item.who}`}>
 {item.who === 'ai' ? <img className="coach-message-icon" src="/collage-web/socrates-coach-cutout.png" alt="" aria-hidden="true"/> : <img className="user-message-mark profile-message-avatar" src={profileAvatarSrc} alt="" aria-hidden="true"/>}
 <span className="message-label">{item.who === 'ai' ? 'Socrates · your coach' : 'You'}</span>
 <span className="reference-message-sheet"><span className="message-copy">{item.text}</span>{item.sources?.length ? <span className="research-sources">Sources: {item.sources.map((source) => <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer">{source.title}</a>)}</span> : null}</span>
 </motion.div>)}
 {sending && <motion.div className="chat-loading" role="status" aria-live="polite" initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}><img src="/collage-web/socrates-coach-cutout.png" alt="" aria-hidden="true"/><span>Following your thought<span className="chat-thinking-dots" aria-hidden="true"><i/><i/><i/></span></span></motion.div>}
 </div>
 <div className="study-central-compose-area">
  {error && <GenerationError>{error}</GenerationError>}
 <input ref={chatFileInputRef} className="visually-hidden" type="file" multiple accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp" aria-label="Choose files to attach to this chat" disabled={!chatSessionId} onChange={(event) => { void uploadChatFiles(event.currentTarget.files); event.currentTarget.value = ''; }}/>
 {(threadMaterials.length > 0 || pendingAttachments.length > 0 || uploadingFile) && <div className="chat-attachment-list" aria-label="Files attached to this conversation">
 {[...threadMaterials, ...pendingAttachments].map((material) => <span className="chat-attachment-chip" key={material.id}><FileText/><span>{material.title}</span>{pendingAttachments.some((item) => item.id === material.id) && <button type="button" aria-label={`Remove ${material.title}`} onClick={() => setPendingAttachments((items) => items.filter((item) => item.id !== material.id))}><X/></button>}</span>)}
 {uploadingFile && <span className="chat-attachment-uploading" role="status"><Upload/> Analyzing {uploadingFile}...</span>}
 </div>}
 <div className="reference-composer"><button type="button" className="chat-attach-button" aria-label="Attach a study file" disabled={!chatSessionId || sending || !!uploadingFile || threadMaterials.length + pendingAttachments.length >= 5} onClick={() => chatFileInputRef.current?.click()}><Plus/></button><textarea ref={messageInputRef} rows={1} aria-label="Message your Socratic coach" disabled={!chatSessionId || sending} value={message} onChange={(event) => setMessage(event.currentTarget.value)} placeholder={chatSessionId ? 'Share a thought…' : 'Choose a study session'} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} /><button type="button" aria-label="Send message" disabled={!chatSessionId || sending || !!uploadingFile || !message.trim()} onClick={() => void send()}><Send/></button></div>

 </div>
 </section>
 </>}
 </div>
 <AnimatePresence>
 {sidebarOpen && <>
 <motion.button type="button" className="study-central-backdrop" aria-label="Close Study Central sidebar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSidebarOpen(false)}/>
 <motion.aside ref={sidebarRef} id="study-central-sidebar" className="study-central-sidebar" role="dialog" aria-modal="true" aria-label="Study Central menu" initial={reduceMotion ? { opacity: 0 } : { x: '-100%' }} animate={reduceMotion ? { opacity: 1 } : { x: 0 }} exit={reduceMotion ? { opacity: 0 } : { x: '-100%' }} transition={reduceMotion ? { duration: .12 } : { type: 'spring', stiffness: 330, damping: 34 }}>
 <StudySessionPicker sessions={chatSessions} goals={bootstrap.goals} selectedStudySessionId={selectedStudySessionId} onSelect={selectStudySession} disabled={sending || !!uploadingFile}/>
 <div className="study-central-sidebar-top"><div className="study-central-sidebar-brand"><span className="study-central-brand-mark"><Brain/></span><span><strong>StudyNous</strong></span></div><button ref={sidebarCloseRef} type="button" className="study-central-close-button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}><X/></button></div>
 <button type="button" className="study-central-new-chat" disabled={!chatSessionId || sending || !!uploadingFile} onClick={startNewChat}><Plus/><span>New chat</span></button>
 <nav className="study-central-nav" aria-label="Study tools">
 <button type="button" className="active" aria-current="page" onClick={() => { setSidebarOpen(false); go('session'); }}><MessageCircle/><span>Chat</span></button>
 <button type="button" onClick={() => { setSidebarOpen(false); go('cards'); }}><RotateCcw/><span>Flashcards</span></button>
 <button type="button" onClick={() => { setSidebarOpen(false); go('quiz'); }}><Target/><span>Quiz</span></button>
 <button type="button" onClick={() => { setSidebarOpen(false); go('sounds'); }}><Headphones/><span>Focus sounds</span><span className="study-central-sound-name">{soundName}</span></button>
 </nav>
 <StudyCentralHistory chats={chatHistory.filter((entry) => entry.studySessionId === selectedStudySessionId)} sessions={bootstrap.sessions} selectedChatId={threadId} selectedSessionId={selectedStudySessionId} onOpenChat={(entry) => void openSavedChat(entry)} onDeleteChat={removeSavedChat} onOpenSession={(id) => { if (!sending && !uploadingFile) { selectStudySession(id); setSidebarOpen(false); } }} onDeleteSession={(session) => onDeleteStudySession(session.id)} initialTab={openSessionBrowserAtStart ? 'sessions' : 'chats'}/>
 <div className="study-central-sidebar-bottom">
 <button type="button" className="study-central-new-session" disabled={sending || !!uploadingFile} onClick={startNewSession}><Plus/><span>Start new study session</span><ArrowRight/></button>
 <section className={`study-central-timer ${timerRunning ? 'is-running' : ''}`} aria-label="Focus timer">
 <div className="study-central-timer-heading"><span><Clock3/> Focus timer</span><small>{timerSeconds === 0 ? 'Complete' : timerRunning ? 'Focusing' : 'Ready'}</small></div>
 <div className="study-central-timer-main"><div className="active-session-ring" style={{ '--timer-progress': `${Math.max(0, Math.min(100, 100 - (timerSeconds / timerDurationSeconds) * 100))}%` } as CSSProperties} role="timer" aria-label={`${mm} minutes ${ss} seconds remaining`}><span>{mm}:{ss}</span></div><div className="study-central-timer-copy"><strong>{focusTimerLabel}</strong></div><div className="timer-controls"><button type="button" className="focus-timer-toggle" onClick={onToggleTimer} aria-label={timerRunning ? 'Pause study timer' : timerCanFinish ? 'Resume study timer' : 'Start study timer'}>{timerRunning ? <Pause/> : <Play/>}<span>{timerRunning ? 'Pause' : timerCanFinish ? 'Resume' : 'Start'}</span></button><button type="button" className="focus-timer-finish" disabled={!timerCanFinish} onClick={onResetTimer}>Finish</button></div></div>
 </section>
 </div>
 </motion.aside>
 </>}
 </AnimatePresence>
 </div>
 </Page>;
}

function PlanStepsPanel({ goal, sessions, onStartSession, onUseInChat }: { goal: StudyGoalRecord | undefined; sessions: StudySessionRecord[]; onStartSession: (id: string) => Promise<void>; onUseInChat: (step: PlanStepRecord) => void }) {
 const [steps, setSteps] = useState<PlanStepRecord[]>([]);
 const [openStepId, setOpenStepId] = useState<string | null>(null);
 const [loading, setLoading] = useState(false);
 const [generating, setGenerating] = useState(false);
 const [startingSession, setStartingSession] = useState(false);
 const [error, setError] = useState('');
 const screen = resolvePlanStepsScreen(steps, openStepId);
 const selected = screen.kind === 'detail' ? screen.step : undefined;
 const nextSession = nextSessionForPlanSteps(steps, sessions);

 useEffect(() => {
  let mounted = true;
  setSteps([]); setOpenStepId(null); setError('');
  if (!goal) { setLoading(false); return () => { mounted = false; }; }
  setLoading(true);
  api.get<{ steps: PlanStepRecord[] }>(`/api/goals/${goal.id}/plan-steps`)
   .then(({ steps: result }) => { if (mounted) setSteps(stepsForPlan(result, goal.id)); })
   .catch((cause: unknown) => { if (mounted) setError(explainAccessError(cause)); })
   .finally(() => { if (mounted) setLoading(false); });
  return () => { mounted = false; };
 }, [goal?.id]);

 const openStep = async (step: PlanStepRecord) => {
  setOpenStepId(step.id); setError('');
  if (step.instructions?.length && step.completionCondition) return;
  setGenerating(true);
  try {
   const result = await api.post<{ step: Partial<PlanStepRecord> & Pick<PlanStepRecord, 'id'> }>(`/api/plan-steps/${step.id}/execution`, {});
   setSteps((current) => current.map((item) => item.id === step.id ? { ...item, ...result.step } : item));
  } catch (cause) { setError(explainAccessError(cause)); }
  finally { setGenerating(false); }
 };

 const startStep = async () => {
  if (!selected || selected.status === 'completed' || generating) return;
  setError('');
  try {
   const { step: updated } = await api.patch<{ step: Partial<PlanStepRecord> & Pick<PlanStepRecord, 'id' | 'status'> }>(`/api/plan-steps/${selected.id}/status`, { status: 'in_progress' });
   const active = { ...selected, ...updated };
   setSteps((current) => current.map((item) => item.id === active.id ? active : item));
  } catch (cause) { setError(explainAccessError(cause)); }
 };

 const completeStep = async () => {
  if (!selected || selected.status !== 'in_progress') return;
  setError('');
  try {
   const { step: updated } = await api.patch<{ step: Partial<PlanStepRecord> & Pick<PlanStepRecord, 'id' | 'status'> }>(`/api/plan-steps/${selected.id}/status`, { status: 'completed' });
   setSteps((current) => current.map((item) => item.id === selected.id ? { ...item, ...updated } : item));
  } catch (cause) { setError(explainAccessError(cause)); }
 };

 const returnToBoard = () => { setOpenStepId(null); setError(''); setGenerating(false); };

 const startNextSession = async () => {
  if (!nextSession || startingSession) return;
  setStartingSession(true); setError('');
  try { await onStartSession(nextSession.id); }
  catch (cause) { setError(explainAccessError(cause)); }
  finally { setStartingSession(false); }
 };

 return <section className={`plan-steps-panel${screen.kind === 'detail' ? ' is-detail' : ''}`} aria-label="Plan Steps">
  {screen.kind === 'overview' && <div className="plan-steps-intro"><span className="study-central-eyebrow"><ListChecks/> YOUR STUDY PATH</span><h2>{goal ? goal.title : 'Your plan steps'}</h2><p>{goal ? 'Choose a step to see its guide.' : 'Choose a planned study session to see its steps here.'}</p></div>}
  {error && screen.kind === 'overview' && <GenerationError>{error}</GenerationError>}
  {goal && !loading && steps.length > 0 && screen.kind === 'overview' && <div className="plan-steps-overview">
   <section className="plan-steps-corkboard" aria-label="Plan steps board">
    <nav className="plan-steps-note-list" aria-label="Steps in this plan">{steps.map((step, index) => <button type="button" key={step.id} className={`plan-step-paper plan-step-paper-${index % 4 + 1}`} onClick={() => void openStep(step)} aria-label={`Open step ${step.stepNumber}: ${step.title}`}>
     <span className={`plan-step-tape plan-step-tape-${index % 4 + 1}`} aria-hidden="true"/>
     <span className="plan-step-paper-head"><span className="plan-step-paper-number">{String(step.stepNumber).padStart(2, '0')}</span><ListChecks aria-hidden="true"/></span>
     <span className="plan-step-paper-meta">{step.estimatedMinutes} min · {planStepStatusLabel(step.status)}</span>
     <strong>{step.title}</strong><span className="plan-step-paper-objective">{step.objective}</span>
     <span className="plan-step-paper-link">Open this step <ArrowRight aria-hidden="true"/></span>
    </button>)}</nav>
   </section>
   <button type="button" className="plan-steps-start" disabled={!nextSession || startingSession} onClick={() => void startNextSession()}>{startingSession ? 'Starting session…' : nextSession?.status === 'in_progress' ? 'Continue session' : nextSession ? 'Start session' : 'Plan complete'}<ArrowRight aria-hidden="true"/></button>
  </div>}
  {!goal ? <div className="plan-steps-empty"><BookOpen/><strong>No selected study plan</strong><p>Pick one of your study sessions from the menu, then return to Plan Steps.</p></div> : loading ? <div className="plan-steps-loading" role="status">Opening your saved plan steps…</div> : !steps.length ? <div className="plan-steps-empty"><BookOpen/><strong>No steps are saved for this plan yet</strong><p>Your existing plan and its results are unchanged. Plan Steps only displays persisted plan work.</p></div> : <div className="plan-steps-layout">
   <nav className="plan-steps-list" aria-label="Steps in this plan">{steps.map((step) => <button type="button" key={step.id} className={selected?.id === step.id ? 'selected' : ''} aria-current={selected?.id === step.id ? 'step' : undefined} onClick={() => void openStep(step)}><span className="plan-step-number">{String(step.stepNumber).padStart(2, '0')}</span><span className="plan-step-list-copy"><strong>{step.title}</strong><small>{step.estimatedMinutes} min · {planStepStatusLabel(step.status)}</small></span><ArrowRight/></button>)}</nav>
   {selected && <article className="plan-step-detail"><div className="plan-step-detail-heading"><span>STEP {selected.stepNumber} · {selected.estimatedMinutes} MIN</span><span className={`plan-step-status is-${selected.status}`}>{planStepStatusLabel(selected.status)}</span></div><h3>{selected.title}</h3><p className="plan-step-objective">{selected.objective}</p>
    {generating ? <p className="plan-steps-loading" role="status">Preparing your step guide from its study materials…</p> : selected.instructions?.length ? <><p className="plan-step-execution-objective">{selected.executionObjective}</p><div className="plan-step-instructions"><h4>Work through it</h4><ol>{selected.instructions.map((instruction, index) => <li key={`${selected.id}-${index}`}>{instruction}</li>)}</ol></div><div className="plan-step-completion"><CheckCircle2/><span><strong>You’re done when</strong>{selected.completionCondition}</span></div>{!!selected.requiredMaterials?.length && <div className="plan-step-materials"><small>USE THIS MATERIAL</small>{selected.requiredMaterials.map((material) => <span key={material.id}><FileText/>{material.title}</span>)}</div>}</> : <p className="plan-steps-loading">Open this step to prepare its practical guide.</p>}
    {error && <GenerationError>{error}</GenerationError>}
    <div className="plan-step-actions">{selected.status === 'not_started' ? <button type="button" className="plan-step-primary" disabled={generating || !selected.instructions?.length} onClick={() => void startStep()}><Play/> Start step</button> : selected.status === 'in_progress' ? <button type="button" className="plan-step-primary" onClick={() => void completeStep()}><Check/> Mark step complete</button> : <span className="plan-step-done"><CheckCircle2/> Step complete</span>}<button type="button" className="plan-step-chat-link" onClick={() => onUseInChat(selected)}><MessageCircle/> Discuss with Socratic coach</button></div>
    </article>}
    {selected && <button type="button" className="plan-step-back" onClick={returnToBoard}><ArrowLeft/> Plan Steps</button>}
  </div>}
 </section>;
}

function StudyCentralToolChrome({ active, title, go, soundName, focusTimerLabel, timerCanFinish, timerSeconds, timerDurationSeconds, timerRunning, onToggleTimer, onResetTimer, onBreak, manualBreakCount, manualBreakLimit, sessions, goals, selectedStudySessionId, onOpenStudySession, onClearSelectedStudySession, onDeleteStudySession }: { active: 'cards' | 'quiz'; title: string; go: (route: Route) => void; soundName: string; focusTimerLabel?: string; timerCanFinish?: boolean; timerSeconds: number; timerDurationSeconds: number; timerRunning: boolean; onToggleTimer: () => void; onResetTimer: () => void; onBreak: () => void; manualBreakCount: number; manualBreakLimit: number; sessions: StudySessionRecord[]; goals: StudyGoalRecord[]; selectedStudySessionId: string | null; onOpenStudySession: (id: string) => void; onClearSelectedStudySession: () => void; onDeleteStudySession: (id: string) => Promise<void> }) {
 const [sidebarOpen, setSidebarOpen] = useState(false);
 const [chatHistory, setChatHistory] = useState<StudyChatEntry[]>([]);
 const menuButtonRef = useRef<HTMLButtonElement>(null);
 const closeButtonRef = useRef<HTMLButtonElement>(null);
 const sidebarRef = useRef<HTMLElement>(null);
 const fullscreen = useBrowserFullscreen();
 const mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
 const ss = String(timerSeconds % 60).padStart(2, '0');
 const timerSession = sessions.find((session) => session.id === selectedStudySessionId);
 const timerGoal = goals.find((goal) => goal.id === timerSession?.goalId);
 const timerLabel = focusTimerLabel ?? [timerGoal?.subject, timerSession?.planStepTitle ?? timerSession?.title ?? title].filter(Boolean).join(' · ');
 const canFinishTimer = timerCanFinish ?? (timerRunning || timerSeconds < timerDurationSeconds);

 useEffect(() => {
 let mounted = true;
 setChatHistory([]);
 if (!selectedStudySessionId) return () => { mounted = false; };
 api.get<{ threads: StudyChatEntry[] }>(`/api/chat/threads?studySessionId=${encodeURIComponent(selectedStudySessionId)}`)
 .then(({ threads }) => { if (mounted) setChatHistory(threads); })
 .catch(() => { if (mounted) setChatHistory([]); });
 return () => { mounted = false; };
 }, [selectedStudySessionId]);

 useEffect(() => {
 if (!sidebarOpen) return;
 closeButtonRef.current?.focus();
 const onKeyDown = (event: KeyboardEvent) => {
 if (event.key === 'Escape') { setSidebarOpen(false); return; }
 if (event.key !== 'Tab') return;
 const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],textarea,input,[tabindex]:not([tabindex="-1"])');
 if (!focusable?.length) return;
 const first = focusable[0];
 const last = focusable[focusable.length - 1];
 if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
 else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
 };
 window.addEventListener('keydown', onKeyDown);
 return () => { window.removeEventListener('keydown', onKeyDown); menuButtonRef.current?.focus(); };
 }, [sidebarOpen]);

 const navigate = (route: Route) => { setSidebarOpen(false); go(route); };
 const newChat = () => {
 window.sessionStorage.removeItem(studyThreadStorageKey('socratic', selectedStudySessionId));
 window.sessionStorage.removeItem(studyThreadStorageKey('productive', selectedStudySessionId));
 window.sessionStorage.setItem(pendingStudyChatModeStorageKey, 'socratic');
 navigate('session');
 };
 const newSession = () => {
 window.sessionStorage.removeItem(studyThreadStorageKey('socratic', selectedStudySessionId));
 window.sessionStorage.removeItem(studyThreadStorageKey('productive', selectedStudySessionId));
 window.sessionStorage.setItem(pendingStudyChatModeStorageKey, 'socratic');
 onClearSelectedStudySession();
 navigate('setup');
 };
 const openChat = async (entry: StudyChatEntry) => {
 try {
 const saved = await api.get<{ thread: { studySessionId?: string | null } }>(`/api/chat/threads/${entry.id}?studySessionId=${encodeURIComponent(entry.studySessionId ?? '')}`);
 const sessionId = saved.thread.studySessionId;
 if (!sessionId) throw new ApiClientError('THREAD_SESSION_MISMATCH', 'This conversation has no study session and cannot be opened here.', 409);
 onOpenStudySession(sessionId);
 window.sessionStorage.setItem(studyThreadStorageKey(entry.mode, sessionId), entry.id);
 window.sessionStorage.setItem(pendingStudyChatModeStorageKey, entry.mode);
 navigate('session');
 } catch { navigate('session'); }
 };
 const deleteChat = async (entry: StudyChatEntry) => {
 await api.delete(`/api/chat/threads/${entry.id}?studySessionId=${encodeURIComponent(entry.studySessionId ?? '')}`);
 const next = chatHistory.filter((item) => item.id !== entry.id);
 setChatHistory(next);
 for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
 const key = window.sessionStorage.key(index);
 if (key?.startsWith('studynous:thread:') && window.sessionStorage.getItem(key) === entry.id) window.sessionStorage.removeItem(key);
 }
 };
 const openStudySession = (id: string) => { onOpenStudySession(id); navigate('session'); };
 return <>
 <header className="study-central-topbar study-central-tool-header">
 <button ref={menuButtonRef} type="button" className="study-central-menu-button" aria-label={sidebarOpen ? 'Close Study Central sidebar' : 'Open Study Central sidebar'} aria-expanded={sidebarOpen} aria-controls="study-central-sidebar" onClick={() => setSidebarOpen((open) => !open)}><Menu/></button>
 <div className="study-central-heading"><span>Study Central</span><strong>{title}</strong></div>
 <div className="study-central-header-actions"><span className="break-counter">Breaks {manualBreakCount}/{manualBreakLimit}</span><button type="button" className="study-central-break-button" disabled={manualBreakCount >= manualBreakLimit} onClick={onBreak}><CirclePause/><span>Take a break</span></button><button type="button" className="study-central-fullscreen-button" onClick={() => void fullscreen.toggle()} aria-label={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'} title={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'}>{fullscreen.active ? <Minimize2/> : <Maximize2/>}</button></div>
 </header>
 <AnimatePresence>
 {sidebarOpen && <>
 <motion.button type="button" className="study-central-backdrop" aria-label="Close Study Central sidebar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSidebarOpen(false)}/>
 <motion.aside ref={sidebarRef} id="study-central-sidebar" className="study-central-sidebar" role="dialog" aria-modal="true" aria-label="Study Central menu" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', stiffness: 330, damping: 34 }}>
 <StudySessionPicker sessions={sessions} goals={goals} selectedStudySessionId={selectedStudySessionId} onSelect={onOpenStudySession}/>
 <div className="study-central-sidebar-top"><div className="study-central-sidebar-brand"><span className="study-central-brand-mark"><Brain/></span><span><strong>StudyNous</strong></span></div><button ref={closeButtonRef} type="button" className="study-central-close-button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}><X/></button></div>
 <button type="button" className="study-central-new-chat" disabled={!selectedStudySessionId} onClick={newChat}><Plus/><span>New chat</span></button>
 <nav className="study-central-nav" aria-label="Study tools">
 <button type="button" className="" onClick={() => navigate('session')}><MessageCircle/><span>Chat</span></button>
 <button type="button" className={active === 'cards' ? 'active' : ''} aria-current={active === 'cards' ? 'page' : undefined} onClick={() => navigate('cards')}><RotateCcw/><span>Flashcards</span></button>
 <button type="button" className={active === 'quiz' ? 'active' : ''} aria-current={active === 'quiz' ? 'page' : undefined} onClick={() => navigate('quiz')}><Target/><span>Quiz</span></button>
 <button type="button" onClick={() => navigate('sounds')}><Headphones/><span>Focus sounds</span><span className="study-central-sound-name">{soundName}</span></button>
 </nav>
 <StudyCentralHistory chats={chatHistory.filter((entry) => entry.studySessionId === selectedStudySessionId)} sessions={sessions} selectedSessionId={selectedStudySessionId} onOpenChat={openChat} onDeleteChat={deleteChat} onOpenSession={openStudySession} onDeleteSession={(session) => onDeleteStudySession(session.id)}/>
 <div className="study-central-sidebar-bottom">
 <button type="button" className="study-central-new-session" onClick={newSession}><Plus/><span>Start new study session</span><ArrowRight/></button>
 <section className={`study-central-timer ${timerRunning ? 'is-running' : ''}`} aria-label="Focus timer">
 <div className="study-central-timer-heading"><span><Clock3/> Focus timer</span><small>{timerSeconds === 0 ? 'Complete' : timerRunning ? 'Focusing' : 'Ready'}</small></div>
 <div className="study-central-timer-main"><div className="active-session-ring" style={{ '--timer-progress': `${Math.max(0, Math.min(100, 100 - (timerSeconds / timerDurationSeconds) * 100))}%` } as CSSProperties} role="timer" aria-label={`${mm} minutes ${ss} seconds remaining`}><span>{mm}:{ss}</span></div><div className="study-central-timer-copy"><strong>{timerLabel}</strong></div><div className="timer-controls"><button type="button" className="focus-timer-toggle" onClick={onToggleTimer} aria-label={timerRunning ? 'Pause study timer' : canFinishTimer ? 'Resume study timer' : 'Start study timer'}>{timerRunning ? <Pause/> : <Play/>}<span>{timerRunning ? 'Pause' : canFinishTimer ? 'Resume' : 'Start'}</span></button><button type="button" className="focus-timer-finish" disabled={!canFinishTimer} onClick={onResetTimer}>Finish</button></div></div>
 </section>
 </div>
 </motion.aside>
 </>}
 </AnimatePresence>
 </>;
}


const MANUAL_BREAK_COUNTS_KEY = 'studynous:manual-break-counts:v1';
const AUTO_BREAK_PROGRESS_KEY = 'studynous:auto-break-progress:v1';
const FOCUS_PROMPTS_HANDLED_KEY = 'studynous:focus-prompts-handled:v1';

function readStoredNumberMap(key: string, storage: AccountStorage = window.localStorage): Record<string, number> {
 try {
  const value: unknown = JSON.parse(storage.getItem(key) ?? '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0));
 } catch { return {}; }
}

function readHandledFocusPromptIds(storage: AccountStorage = window.localStorage) {
 try {
  const value: unknown = JSON.parse(storage.getItem(FOCUS_PROMPTS_HANDLED_KEY) ?? '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {} as Record<string, true>;
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, true] => entry[1] === true));
 } catch { return {} as Record<string, true>; }
}

function markFocusPromptHandled(sessionId: string, storage: AccountStorage = window.localStorage) {
 const handled = readHandledFocusPromptIds(storage);
 handled[sessionId] = true;
 const recent = Object.fromEntries(Object.entries(handled).slice(-500));
 try { storage.setItem(FOCUS_PROMPTS_HANDLED_KEY, JSON.stringify(recent)); } catch { /* Keep the once-per-session guard in server state when storage is unavailable. */ }
}

function BreakModal({ close, onPauseFocusTimer }: { close: () => void; onPauseFocusTimer?: () => Promise<void> }) {
 const [mins, setMins] = useState(5);
 const [endsAt, setEndsAt] = useState<number | null>(null);
 const [secondsLeft, setSecondsLeft] = useState(0);
 const [starting, setStarting] = useState(false);
 const [startError, setStartError] = useState('');
 useEffect(() => {
 if (endsAt === null) return;
 let interval = 0;
 const tick = () => {
 const remaining = remainingBreakSeconds(endsAt);
 setSecondsLeft(remaining);
 if (remaining === 0) window.clearInterval(interval);
 };
 interval = window.setInterval(tick, 1000);
 tick();
 return () => window.clearInterval(interval);
 }, [endsAt]);
 const startBreak = async () => {
 setStarting(true);
 setStartError('');
 try {
 await onPauseFocusTimer?.();
 const expiry = Date.now() + mins * 60_000;
 setEndsAt(expiry);
 setSecondsLeft(remainingBreakSeconds(expiry));
 } catch (cause) {
 setStartError(explainAccessError(cause));
 } finally {
 setStarting(false);
 }
 };
 const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
 const ss = String(secondsLeft % 60).padStart(2, '0');
 const active = endsAt !== null;
 const complete = active && secondsLeft === 0;
 return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
 <motion.div className="break-modal" role="dialog" aria-modal="true" aria-labelledby="break-modal-title" initial={{ opacity: 0, scale: .9, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .94, y: 12 }} transition={{ type: 'spring', stiffness: 280, damping: 30 }}>
 <div className="break-sky"><Cloud/><span/><span/></div>
 <Pill tone="soft">{complete ? 'Break complete' : active ? 'Your break is underway' : 'A deliberate pause'}</Pill>
 <h2 id="break-modal-title">{complete ? <>Ready to<br/><em>return?</em></> : active ? <>Take a moment<br/><em>to breathe.</em></> : <>Let your mind<br/><em>breathe.</em></>}</h2>
 {active ? <>
 <div className="break-countdown" role="timer" aria-live="polite" aria-label={complete ? 'Break complete' : `${mm} minutes ${ss} seconds remaining`}>{mm}:{ss}</div>
 <p>{complete ? 'Your break is complete. Your study timer is paused and ready when you are.' : 'Your study timer is paused. Take this time away from your work.'}</p>
 <PrimaryButton className="wide" onClick={close}>{complete ? 'Return to studying' : 'End break and return'} <ArrowRight/></PrimaryButton>
 </> : <>
 <p>A short break protects the quality of your next focus block.</p>
 <div className="break-options">{[5, 7, 10].map((option) => <button type="button" aria-pressed={mins === option} className={mins === option ? 'selected' : ''} onClick={() => setMins(option)} key={option}><strong>{option}</strong><span>min</span>{mins === option && <Check aria-hidden="true"/>}</button>)}</div>
 {startError && <p className="break-start-error" role="alert">{startError}</p>}
 <PrimaryButton className="wide" disabled={starting} onClick={() => void startBreak()}>{starting ? 'Starting...' : `Start ${mins}-minute break`} <TimerReset/></PrimaryButton>
 <TertiaryButton onClick={close}>Not now</TertiaryButton>
 </>}
 </motion.div>
 </motion.div>;
}


function QuizScreen({go,goBack}:{go:(r:Route)=>void;goBack:()=>void}) { const [index,setIndex]=useState(0);const [selected,setSelected]=useState<number|null>(null);const [score,setScore]=useState(0);const [finished,setFinished]=useState(false);const [breakOpen,setBreakOpen]=useState(false);const q=quizQuestions[index];const choose=(i:number)=>{if(selected!==null)return;setSelected(i);if(i===q.answer)setScore(s=>s+1)}; const next=()=>{if(index===quizQuestions.length-1)setFinished(true);else{setIndex(i=>i+1);setSelected(null)}};return <Page className="reference-page"><StudyReferenceHeader go={go} goBack={goBack} active="quiz" onBreak={()=>setBreakOpen(true)}/><div className="reference-progress"><span>Checkpoint quiz</span><div>{quizQuestions.map((_,i)=><i key={i} className={i<=index?'active':''}/>)}</div><strong>{index+1} / {quizQuestions.length}</strong></div><div className="quiz-reference-shell">{!finished?<motion.section key={index} {...slideIn} className="quiz-reference-card"><h1>{q.q}</h1><p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p><div className="answers reference-answers">{q.options.map((o,i)=><button key={o} onClick={()=>choose(i)} className={selected===null?'':i===q.answer?'correct':i===selected?'wrong':'muted'}><span>{String.fromCharCode(65+i)}</span>{o}{selected!==null&&i===q.answer&&<Check/>}</button>)}</div>{selected!==null&&<motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="reference-feedback"><Sparkles/><span><strong>{selected===q.answer?'Exactly.':'Not quite - use the relationship.'}</strong>{selected===q.answer?'You matched the organelle to its energy role.':q.hint}</span></motion.div>}<button className="reference-primary" disabled={selected===null} onClick={next}>{index===quizQuestions.length-1?'See result':'Next question'}<ArrowRight/></button></motion.section>:<section className="quiz-reference-card result-reference-card"><div className="result-orb"><Check/></div><span className="reference-kicker">Checkpoint complete</span><h1>{score}/{quizQuestions.length} <em>understood</em></h1><p>You connected the core systems. One relationship should return in your next spaced review.</p><button className="reference-primary" onClick={()=>go('session')}>Return to session <ArrowRight/></button></section>}</div><AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page> }

function CardsScreen({go,goBack}:{go:(r:Route)=>void;goBack:()=>void}) { const [index,setIndex]=useState(0);const [flipped,setFlipped]=useState(false);const [known,setKnown]=useState(0);const [breakOpen,setBreakOpen]=useState(false);const next=(yes:boolean)=>{if(yes)setKnown(x=>x+1);setFlipped(false);setTimeout(()=>setIndex(i=>(i+1)%cards.length),130)};return <Page className="reference-page"><StudyReferenceHeader go={go} goBack={goBack} active="cards" onBreak={()=>setBreakOpen(true)}/><div className="reference-progress"><span>Active recall</span><div>{cards.map((_,i)=><i key={i} className={i<=index?'active':''}/>)}</div><strong>{index+1} / {cards.length}</strong></div><section className="flashcards-reference-shell"><div className="flashcards-reference-intro"><span className="reference-kicker">Biology | Cell systems</span><h1>Recall it before<br/><em>you reveal it.</em></h1><p>{known} remembered this round</p></div><div className="reference-deck-wrap">{[2,1].map(n=><div key={n} className={`reference-deck-ghost ghost-${n}`}/>)}<motion.button aria-label="Flip flashcard" className="reference-flashcard" onClick={()=>setFlipped(!flipped)} animate={{rotateY:flipped?180:0}} transition={{type:'spring',stiffness:210,damping:24}}><div className="reference-card-face front"><span className="reference-kicker">Concept {index+1}</span><Brain/><h2>{cards[index][0]}</h2><small>Tap to reveal</small></div><div className="reference-card-face back"><span className="reference-kicker">In your own words</span><Sparkles/><p>{cards[index][1]}</p><small>Tap to hide</small></div></motion.button></div><div className="reference-recall-actions"><button onClick={()=>next(false)}><RotateCcw/>Review again</button><button onClick={()=>next(true)}><Check/>I remembered</button></div></section><AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page> }

function CustomToolPrompt({kind,onCreate,initialTopic='',isGenerating=false}:{kind:'flashcards'|'quiz';onCreate:(topic:string)=>void;initialTopic?:string;isGenerating?:boolean}) {
 const [topic,setTopic]=useState(initialTopic);
 useEffect(()=>setTopic(initialTopic),[initialTopic]);
  const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const clean=topic.trim();if(!clean||isGenerating)return;onCreate(clean)};
 return <form className="custom-tool-prompt" onSubmit={submit}>
 <label htmlFor={`custom-${kind}`}>{initialTopic ? `${kind === 'quiz' ? 'Quiz' : 'Flashcards'} for this step` : `Make your own ${kind}`}</label>
  <div><input id={`custom-${kind}`} disabled={isGenerating} value={topic} onChange={event=>setTopic(event.target.value)} placeholder={`What should your ${kind} cover?`}/><button type="submit" disabled={isGenerating} aria-label={isGenerating ? `Creating ${kind}` : initialTopic ? `${kind === 'quiz' ? 'Create quiz' : 'Create flashcards'} for ${initialTopic}` : `Create custom ${kind}`}><WandSparkles/></button></div>
 </form>;
}

function LegacyQuizWorkspaceScreen({go,goBack}:{go:(r:Route)=>void;goBack:()=>void}) {
 const [index,setIndex]=useState(0); const [selected,setSelected]=useState<number|null>(null); const [score,setScore]=useState(0); const [finished,setFinished]=useState(false); const [breakOpen,setBreakOpen]=useState(false); const [customTopic,setCustomTopic]=useState('');
 const questions=customTopic?[{q:`Which approach would best help you understand ${customTopic}?`,options:['Define it clearly and connect it to one example','Memorise a phrase without context','Collect unrelated facts','Guess from the wording alone'],answer:0,hint:`Connect ${customTopic} to a clear definition and a concrete example.`}]:quizQuestions;
 const q=questions[index];
 const choose=(answer:number)=>{if(selected!==null)return;setSelected(answer);if(answer===q.answer)setScore(value=>value+1)};
 const next=()=>{if(index===questions.length-1)setFinished(true);else{setIndex(value=>value+1);setSelected(null)}};
 const createQuiz=(topic:string)=>{setCustomTopic(topic);setIndex(0);setSelected(null);setScore(0);setFinished(false)};
 return <Page className="reference-page tool-reference-page quiz-reference-page">
 <StudyReferenceHeader go={go} goBack={goBack} active="quiz" onBreak={()=>setBreakOpen(true)} collage={false}/>
 <section className="quiz-tool-reference">
 <div className="quiz-topic-prompt"><CustomToolPrompt kind="quiz" onCreate={createQuiz}/></div>
<GenerationFeedback kind="quiz" state="success" count={questions.length}/><div className="reference-progress" aria-label={`Question ${index+1} of ${questions.length}`}>
 <span>{customTopic?`Custom quiz | ${customTopic}`:'Checkpoint quiz'}</span>
 <div>{questions.map((_,itemIndex)=><i key={itemIndex} className={itemIndex<=index?'active':''}/>)}</div>
 <strong>{index+1} / {questions.length}</strong>
 </div>
 <div className="quiz-reference-shell">
 {!finished?<motion.section key={`${customTopic}-${index}`} {...slideIn} className="quiz-reference-card">
 <header className="quiz-sheet-heading">
 <div><span className="reference-kicker">{customTopic||'Biology | Cell systems'}</span><h2>Checkpoint <em>quiz.</em></h2></div>
 <img src="/collage-web/quiz-learning-cutout.png" alt="" aria-hidden="true"/>
 </header>

 <h1>{q.q}</h1>
 <p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p>
 <div className="answers reference-answers">
 {q.options.map((option,answerIndex)=><button type="button" key={option} onClick={()=>choose(answerIndex)} className={selected===null?'':answerIndex===q.answer?'correct':answerIndex===selected?'wrong':'muted'}><span>{String.fromCharCode(65+answerIndex)}</span>{option}{selected!==null&&answerIndex===q.answer&&<Check aria-hidden="true"/>}</button>)}
 </div>
 {selected!==null&&<motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="reference-feedback" role="status"><Sparkles aria-hidden="true"/><span><strong>{selected===q.answer?'Exactly.':'Not quite - use the relationship.'}</strong>{selected===q.answer?'You chose the most useful learning approach.':q.hint}</span></motion.div>}
 <button type="button" className="reference-primary" disabled={selected===null} onClick={next}>{index===questions.length-1?'See result':'Next question'}<ArrowRight aria-hidden="true"/></button>
 </motion.section>:<section className="quiz-reference-card result-reference-card">
 <div className="result-orb"><Check/></div><span className="reference-kicker">Checkpoint complete</span><h1>{score}/{questions.length} <em>understood</em></h1>
 <p>{customTopic?`You completed your custom check on ${customTopic}.`:'You connected the core systems. One relationship should return in your next spaced review.'}</p>
 <button type="button" className="reference-primary" onClick={()=>go('session')}>Return to session <ArrowRight/></button>
 </section>}
 </div>
 </section>
 <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence>
 </Page>;
}

function LegacyCardsWorkspaceScreen({go,goBack}:{go:(r:Route)=>void;goBack:()=>void}) {
 const [index,setIndex]=useState(0); const [flipped,setFlipped]=useState(false); const [breakOpen,setBreakOpen]=useState(false);
 const [savedDeck,setSavedDeck]=useState<SavedFlashcardDeck|null>(()=>consumeSelectedFlashcardDeck(window.localStorage));
 const [customTopic,setCustomTopic]=useState(()=>savedDeck?.title??'');
 const [finished,setFinished]=useState(false);
 const activeCards:[string,string][]=savedDeck
 ?savedDeck.cards.map(({front,back})=>[front,back] as [string,string])
 :customTopic?[[`What is the key idea in ${customTopic}?`,`Explain ${customTopic} in your own words, then connect it to one concrete example.`] as [string,string]]
 :cards;
 const cardCount=activeCards.length;
 const currentCard=activeCards[index];
 const createCards=(topic:string)=>{setSavedDeck(null);setCustomTopic(topic);setIndex(0);setFlipped(false);setFinished(false)};
 const finishCards=()=>{
 saveFlashcardDeck({
 id:savedDeck?.id??`flashcards-${Date.now()}`,
 title:customTopic||'Biology | Cell biology',
 cards:activeCards.map(([front,back])=>({front,back})),
 },window.localStorage);
 setFlipped(false);
 setFinished(true);
 };
 const advance=()=>{
 if(getFlashcardAction(index,cardCount)==='finish'){finishCards();return}
 setIndex(value=>value+1);
 setFlipped(false);
 };
 return <Page className="reference-page tool-reference-page flashcards-reference-page">
 <StudyReferenceHeader go={go} goBack={goBack} active="cards" onBreak={()=>setBreakOpen(true)} flashcards/>
 <section className="cards-tool-reference">
 <div className="cards-reference-hero">
 <div className="cards-reference-copy">
 <span className="reference-kicker">{customTopic?customTopic:'Biology | Cell biology'}</span>
 <h1>Flashcards<br/><em>for your review.</em></h1>
 </div>
 <img className="cards-reference-art" src="/flashcard-classical-bust.png" alt="Classical bust collage with a golden sun and navy star"/>
 </div>
 <CustomToolPrompt kind="flashcards" onCreate={createCards}/>
 <section className="flashcards-reference-shell">
 <p className="cards-reference-hint">Tap the card to flip.</p>
 <div className="reference-deck-wrap">
 <img className="cards-paper-stack" src="/flashcard-paper-stack.png" alt="" aria-hidden="true"/>
 <span className="cards-deck-count">{index+1} / {cardCount}</span>
 {finished?<div className="cards-finish-message" role="status" aria-live="polite">
 <CheckCircle2 aria-hidden="true"/>
 <span className="reference-kicker">Review complete</span>

 <button type="button" onClick={()=>go('library')}>Open Library <ArrowRight aria-hidden="true"/></button>
 </div>:<motion.button aria-label={flipped?'Hide flashcard answer':'Reveal flashcard answer'} className="reference-flashcard" onClick={()=>setFlipped(!flipped)} animate={{rotateY:flipped?180:0}} transition={{type:'spring',stiffness:210,damping:24}}>
 <div className="reference-card-face front"><span className="reference-kicker">Concept {index+1}</span><Brain/><h2>{currentCard[0]}</h2><span className="cards-card-underline"/><small>Tap to reveal</small></div>
 <div className="reference-card-face back"><span className="reference-kicker">The idea</span><Sparkles/><p className="cards-card-definition">{currentCard[1]}</p><small>Tap to return</small></div>
 </motion.button>}
 </div>
 </section>
 {!finished&&<div className="cards-reference-controls">
 <button type="button" className="cards-previous" onClick={()=>{setFlipped(false);setIndex(value=>(value-1+cardCount)%cardCount)}}><RotateCcw/>Previous</button>
 <button type="button" className="cards-flip" onClick={advance}>{getFlashcardAction(index,cardCount)==='finish'?'Finish':'Next'}{getFlashcardAction(index,cardCount)==='finish'?<Check/>:<ArrowRight/>}</button>
 </div>}
 <div className="cards-reference-progress" aria-label={'Flashcard '+(index+1)+' of '+cardCount}><span><i style={{width:(((index+1)/cardCount)*100)+'%'}}/></span><strong>{index+1} / {cardCount}</strong></div>
 </section>
 <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence>
 </Page>;
}

type QuizReviewQuestion = { id: string; prompt: string; options: string[]; position: number };
type QuizReviewFeedback = { questionId: string; selectedIndex: number; correctIndex: number; correct: boolean; hint: string; explanation: string; optionExplanations?: string[] };
type QuizResultData = { attempt: { score: number; total: number }; feedback: QuizReviewFeedback[] };

function QuizResults({ quizTitle, result, questions, onCreateAnother }: { quizTitle: string; result: QuizResultData; questions: QuizReviewQuestion[]; onCreateAnother: () => void }) {
 const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
 return <section className="quiz-reference-card result-reference-card quiz-result-card">
 <div className="result-orb"><Check/></div>
 <span className="reference-kicker">{quizTitle || 'Quiz complete'}</span>
 <h1>{result.attempt.score}/{result.attempt.total} <em>correct</em></h1>
 <p>Compare your answer with the correct one. Open any question to see the reasoning.</p>
 <div className="quiz-result-review-heading">
 <h2>Question review</h2>
 <span>{questions.length} questions</span>
 </div>
 <ol className="quiz-result-list">
 {questions.map((item, questionIndex) => {
 const feedback = result.feedback.find((entry) => entry.questionId === item.id);
 const selectedIndex = feedback?.selectedIndex;
 const correctIndex = feedback?.correctIndex;
 const isOpen = expandedQuestionId === item.id;
 const selectedAnswer = selectedIndex === undefined ? 'No answer recorded' : item.options[selectedIndex] ?? 'Answer unavailable';
 const correctAnswer = correctIndex === undefined ? 'Correct answer unavailable' : item.options[correctIndex] ?? 'Answer unavailable';
 const optionReason = selectedIndex === undefined ? undefined : feedback?.optionExplanations?.[selectedIndex];
 return <li key={item.id}>
 <article className={`quiz-result-item ${feedback?.correct ? 'is-correct' : 'needs-review'} ${isOpen ? 'is-open' : ''}`}>
 <button type="button" className="quiz-result-toggle" aria-expanded={isOpen} aria-controls={`quiz-result-explanation-${item.id}`} onClick={() => setExpandedQuestionId((current) => current === item.id ? null : item.id)}>
 <span className="quiz-result-number">{String(questionIndex + 1).padStart(2, '0')}</span>
 <span className="quiz-result-toggle-copy"><span className="quiz-result-status">{feedback?.correct ? 'Correct' : 'Review this question'}</span><strong>{item.prompt}</strong></span>
 <ChevronDown className="quiz-result-chevron" aria-hidden="true"/>
 </button>
 <div className="quiz-result-answers" aria-label={`Answers for question ${questionIndex + 1}`}>
 <div className={feedback?.correct ? 'answer-is-correct' : 'answer-is-selected'}><span>Your answer{selectedIndex === undefined ? '' : ` · ${String.fromCharCode(65 + selectedIndex)}`}</span><strong>{selectedAnswer}</strong></div>
 <div className="answer-is-correct"><span>Correct answer{correctIndex === undefined ? '' : ` · ${String.fromCharCode(65 + correctIndex)}`}</span><strong>{correctAnswer}</strong></div>
 </div>
 <div id={`quiz-result-explanation-${item.id}`} className="quiz-result-explanation" hidden={!isOpen}>
 {isOpen && <>
 <section><h3>Why the correct answer fits</h3><p>{feedback?.explanation || 'Review the key idea in the source material and compare it with the correct choice.'}</p></section>
 {!feedback?.correct && <section><h3>Why your answer misses the question</h3><p>{optionReason || `${selectedAnswer} does not fit the evidence needed here. Compare it with the reasoning for ${correctAnswer} above and the material used for this quiz.`}</p></section>}
 </>}
 </div>
 </article>
 </li>;
 })}
 </ol>
 <button type="button" className="reference-primary" onClick={onCreateAnother}>Create another quiz <ArrowRight/></button>
 </section>;
}

function QuizWorkspaceScreen({ go, bootstrap, refresh, soundName, focusTimerLabel, timerCanFinish, timerSeconds, timerDurationSeconds, timerRunning, onToggleTimer, onResetTimer, selectedStudySessionId, onOpenStudySession, onClearSelectedStudySession, onDeleteStudySession, onRequestBreak, manualBreakCount, manualBreakLimit, autoStartSessionId, onAutoStartConsumed }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap>; soundName: string; focusTimerLabel?: string; timerCanFinish?: boolean; timerSeconds: number; timerDurationSeconds: number; timerRunning: boolean; onToggleTimer: () => void; onResetTimer: () => void; selectedStudySessionId: string | null; onOpenStudySession: (id: string) => void; onClearSelectedStudySession: () => void; onDeleteStudySession: (id: string) => Promise<void>; onRequestBreak: () => void; manualBreakCount: number; manualBreakLimit: number; autoStartSessionId: string | null; onAutoStartConsumed: (id: string) => void }) {
 type Question = { id: string; prompt: string; options: string[]; position: number };
 const [quizId, setQuizId] = useState<string | null>(null);
 const [quizTitle, setQuizTitle] = useState('');
 const [questions, setQuestions] = useState<Question[]>([]);
 const [index, setIndex] = useState(0);
 const [answers, setAnswers] = useState<Record<string, number>>({});
  const [hint, setHint] = useState('');
  const [hintLoading, setHintLoading] = useState(false);
 const [result, setResult] = useState<QuizResultData | null>(null);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const savedQuizOpening = useRef(false);
 useEffect(() => {
  let savedQuizId: string | null = null;
  try {
   savedQuizId = window.sessionStorage.getItem(pendingSavedQuizStorageKey);
   if (savedQuizId) window.sessionStorage.removeItem(pendingSavedQuizStorageKey);
  } catch { /* The Library still exposes the saved quiz if tab storage is unavailable. */ }
  if (!savedQuizId) return;
  savedQuizOpening.current = true;
  setBusy(true);
  setError('');
  void api.get<{ quiz: { id: string; title: string }; questions: Question[] }>(`/api/quizzes/${encodeURIComponent(savedQuizId)}`)
   .then(({ quiz, questions: savedQuestions }) => {
    setQuizId(quiz.id);
    setQuizTitle(quiz.title);
    setQuestions(savedQuestions);
    setIndex(0);
    setAnswers({});
    setHint('');
    setResult(null);
   })
   .catch((cause) => setError(explainAccessError(cause)))
   .finally(() => setBusy(false));
 }, []);
 const selectedPlannedSession = bootstrap.sessions.find((session) => session.id === selectedStudySessionId);
 const materialIds = materialIdsForStudyTool(bootstrap.materials, selectedPlannedSession);
 const [manualMaterialId, setManualMaterialId] = useState('');
 useEffect(() => setManualMaterialId(''), [selectedStudySessionId]);
 const studyToolMaterialIds = selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId ? (manualMaterialId ? [manualMaterialId] : []) : materialIds;
 const activeGoal = bootstrap.goals.find((goal) => goal.id === selectedPlannedSession?.goalId);
 const sessionTopic = bootstrap.topics.find((topic) => topic.id === selectedPlannedSession?.topicId)?.title
 ?? selectedPlannedSession?.title.replace(/^(Learn|Practice|Review|Focus):\s*/i, '')
 ?? '';
 const question = questions[index];
 const createQuiz = async (topic: string) => {
 if (!studyToolMaterialIds.length) { setError('Choose an analyzed material for this calendar quiz first.'); return; }
  setBusy(true); setError(''); setHint(''); setHintLoading(false); setResult(null); setQuestions([]); setAnswers({});
 try {
 const generated = await api.post<{ quiz: { id: string; title: string }; questions: Question[] }>('/api/ai/quizzes', { topic, count: 5, materialIds: studyToolMaterialIds, goalId: activeGoal?.id, studySessionId: selectedPlannedSession?.id });
 setQuizId(generated.quiz.id); setQuizTitle(generated.quiz.title); setQuestions(generated.questions); setIndex(0);
 } catch (cause) { setError(explainAccessError(cause)); }
 finally { setBusy(false); }
 };
 const autoStartedSession = useRef<string | null>(null);
 useEffect(() => {
 if (savedQuizOpening.current || !autoStartSessionId || autoStartSessionId !== selectedStudySessionId || !sessionTopic || (selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId) || autoStartedSession.current === autoStartSessionId) return;
 autoStartedSession.current = autoStartSessionId;
 onAutoStartConsumed(autoStartSessionId);
 void createQuiz(sessionTopic);
 }, [autoStartSessionId, createQuiz, onAutoStartConsumed, selectedPlannedSession, selectedStudySessionId, sessionTopic]);
 const showHint = async () => {
 if (!quizId || !question) return;
  setBusy(true); setHintLoading(true); setError('');
  try { const response = await api.get<{ hint: string }>(`/api/quizzes/${quizId}/questions/${question.id}/hint`); setHint(response.hint); }
  catch (cause) { setError(explainAccessError(cause)); }
  finally { setBusy(false); setHintLoading(false); }
 };
 const advance = async () => {
 if (!question || answers[question.id] === undefined) { setError('Choose an answer before continuing.'); return; }
 if (index < questions.length - 1) { setIndex((current) => current + 1); setHint(''); setError(''); return; }
 if (!quizId) return;
 setBusy(true); setError('');
 try {
 const attempt = await api.post<QuizResultData>(`/api/quizzes/${quizId}/attempts`, { answers: questions.map((item) => ({ questionId: item.id, selectedIndex: answers[item.id] })) });
 setResult(attempt);
 await refresh();
 } catch (cause) { setError(explainAccessError(cause)); }
 finally { setBusy(false); }
 };
 return <Page className="reference-page tool-reference-page quiz-reference-page"><StudyCentralToolChrome active="quiz" title="Quiz" go={go} soundName={soundName} focusTimerLabel={focusTimerLabel} timerCanFinish={timerCanFinish} timerSeconds={timerSeconds} timerDurationSeconds={timerDurationSeconds} timerRunning={timerRunning} onToggleTimer={onToggleTimer} onResetTimer={onResetTimer} onBreak={onRequestBreak} manualBreakCount={manualBreakCount} manualBreakLimit={manualBreakLimit} sessions={bootstrap.sessions} goals={bootstrap.goals} selectedStudySessionId={selectedStudySessionId} onOpenStudySession={onOpenStudySession} onClearSelectedStudySession={onClearSelectedStudySession} onDeleteStudySession={onDeleteStudySession}/><section className="quiz-tool-reference">{!questions.length && <header className="quiz-studio-intro"><div className="quiz-studio-copy"><span className="reference-kicker">Your study material</span><h1>Build a quiz<em>from what you know.</em></h1></div><img className="quiz-studio-collage" src="/collage-web/quiz-creation-cutout.png" alt="" aria-hidden="true" width="160" height="160" fetchPriority="high" decoding="async"/></header>}{selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId && <label className="manual-tool-material">Material for this quiz<select value={manualMaterialId} onChange={(event) => setManualMaterialId(event.target.value)}><option value="">Choose analyzed material</option>{bootstrap.materials.filter((material) => material.status === 'ready').map((material) => <option key={material.id} value={material.id}>{material.title}</option>)}</select></label>}<div className="quiz-topic-prompt"><CustomToolPrompt kind="quiz" initialTopic={sessionTopic} onCreate={(topic) => void createQuiz(topic)} isGenerating={busy}/></div>
 {error && <GenerationError>{error}</GenerationError>}
 {busy && !questions.length ? <GenerationFeedback kind="quiz" state="loading"/> : !questions.length ? <div className="quiz-reference-card quiz-empty-state"><Brain/><h2>Ready when you are</h2><p>Questions will be shaped from your materials.</p></div> : result ? <QuizResults quizTitle={quizTitle} result={result} questions={questions} onCreateAnother={() => { setQuestions([]); setResult(null); setQuizId(null); setAnswers({}); setIndex(0); setHint(''); }}/> : <>
 <GenerationFeedback kind="quiz" state="success" count={questions.length}/>
 <div className="reference-progress" aria-label={`Question ${index + 1} of ${questions.length}`}><span>{quizTitle || 'Study quiz'}</span><div>{questions.map((item, itemIndex) => <i key={item.id} className={itemIndex <= index ? 'active' : ''}/>)}</div><strong>{index + 1} / {questions.length}</strong></div>
 <motion.section key={question.id} {...slideIn} className="quiz-reference-card"><header className="quiz-sheet-heading"><div><span className="reference-kicker">{activeGoal?.subject || 'Your study material'}</span><h2>Checkpoint <em>quiz.</em></h2></div><img src="/collage-web/quiz-creation-cutout.png" alt="" aria-hidden="true"/></header><h1>{question.prompt}</h1><p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p><div className="answers reference-answers">{question.options.map((option, optionIndex) => <button type="button" key={option} aria-pressed={answers[question.id] === optionIndex} onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} className={answers[question.id] === optionIndex ? 'selected' : ''}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div><button type="button" className="quiz-hint-button" disabled={busy} aria-busy={hintLoading} onClick={() => void showHint()}>{hintLoading ? <><span className="quiz-hint-spinner" aria-hidden="true"/>Finding a useful hint...</> : <><Sparkles/>{hint ? 'Hint shown' : 'Give me a hint'}</>}</button>{hint && <p className="reference-feedback" role="status">{hint}</p>}<button type="button" className="reference-primary" disabled={busy} onClick={() => void advance()}>{busy ? 'Saving...' : index === questions.length - 1 ? 'See result' : 'Next question'}<ArrowRight/></button></motion.section>
 </>}
 </section></Page>;
}

function CardsWorkspaceScreen({ go, bootstrap, refresh, soundName, focusTimerLabel, timerCanFinish, timerSeconds, timerDurationSeconds, timerRunning, onToggleTimer, onResetTimer, selectedStudySessionId, onOpenStudySession, onClearSelectedStudySession, onDeleteStudySession, onRequestBreak, manualBreakCount, manualBreakLimit, autoStartSessionId, onAutoStartConsumed, accountStorage }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap>; soundName: string; focusTimerLabel?: string; timerCanFinish?: boolean; timerSeconds: number; timerDurationSeconds: number; timerRunning: boolean; onToggleTimer: () => void; onResetTimer: () => void; selectedStudySessionId: string | null; onOpenStudySession: (id: string) => void; onClearSelectedStudySession: () => void; onDeleteStudySession: (id: string) => Promise<void>; onRequestBreak: () => void; manualBreakCount: number; manualBreakLimit: number; autoStartSessionId: string | null; onAutoStartConsumed: (id: string) => void; accountStorage: AccountStorage }) {
 type FlashcardRecord = { id: string; topicId?: string | null; front: string; back: string; position: number };
  const [deckId, setDeckId] = useState<string | null>(() => consumeSelectedFlashcardDeckId(accountStorage));
 const [deckTitle, setDeckTitle] = useState('');
 const [customTopic, setCustomTopic] = useState('');
 const [deckCards, setDeckCards] = useState<FlashcardRecord[]>([]);
 const [index, setIndex] = useState(0);
 const [flipped, setFlipped] = useState(false);
 const [remembered, setRemembered] = useState(0);
 const [finished, setFinished] = useState(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const selectedPlannedSession = bootstrap.sessions.find((session) => session.id === selectedStudySessionId);
 const materialIds = materialIdsForStudyTool(bootstrap.materials, selectedPlannedSession);
 const [manualMaterialId, setManualMaterialId] = useState('');
 useEffect(() => setManualMaterialId(''), [selectedStudySessionId]);
 const studyToolMaterialIds = selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId ? (manualMaterialId ? [manualMaterialId] : []) : materialIds;
 const activeGoal = bootstrap.goals.find((goal) => goal.id === selectedPlannedSession?.goalId);
 const sessionTopic = bootstrap.topics.find((topic) => topic.id === selectedPlannedSession?.topicId)?.title
 ?? selectedPlannedSession?.title.replace(/^(Learn|Practice|Review|Focus):\s*/i, '')
 ?? '';
 useEffect(() => {
 if (!deckId) return;
 let mounted = true;
 api.get<{ deck: { id: string; title: string }; cards: FlashcardRecord[] }>(`/api/decks/${deckId}`)
 .then((saved) => { if (mounted) { setDeckTitle(saved.deck.title); setDeckCards(saved.cards); } })
 .catch((cause: unknown) => { if (mounted) setError(explainAccessError(cause)); });
 return () => { mounted = false; };
 }, [deckId]);
 const createCards = async (topic: string) => {
 if (!studyToolMaterialIds.length) { setError('Choose an analyzed material for these flashcards first.'); return; }
 setBusy(true); setError(''); setDeckCards([]); setDeckId(null); setFinished(false); setIndex(0); setFlipped(false); setRemembered(0);
 try {
 const generated = await api.post<{ deck: { id: string; title: string }; cards: FlashcardRecord[] }>('/api/ai/flashcards', { topic, count: 12, materialIds: studyToolMaterialIds, goalId: activeGoal?.id, studySessionId: selectedPlannedSession?.id });
 setDeckId(generated.deck.id); setDeckTitle(generated.deck.title); setCustomTopic(topic); setDeckCards(generated.cards);
 } catch (cause) { setError(explainAccessError(cause)); }
 finally { setBusy(false); }
 };
 const autoStartedSession = useRef<string | null>(null);
 useEffect(() => {
 if (!autoStartSessionId || autoStartSessionId !== selectedStudySessionId || !sessionTopic || (selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId) || autoStartedSession.current === autoStartSessionId) return;
 autoStartedSession.current = autoStartSessionId;
 onAutoStartConsumed(autoStartSessionId);
 void createCards(sessionTopic);
 }, [autoStartSessionId, createCards, onAutoStartConsumed, selectedPlannedSession, selectedStudySessionId, sessionTopic]);
 const current = deckCards[index];
 const review = async (rating: 'again' | 'hard' | 'good' | 'easy') => {
 if (!current || busy) return;
 setBusy(true); setError('');
 try {
 await api.post(`/api/flashcards/${current.id}/reviews`, { rating });
 if (rating === 'good' || rating === 'easy') setRemembered((value) => value + 1);
 await refresh();
 setFlipped(false);
 if (index >= deckCards.length - 1) setFinished(true);
 else setIndex((value) => value + 1);
 } catch (cause) { setError(explainAccessError(cause)); }
 finally { setBusy(false); }
 };
 return <Page className="reference-page tool-reference-page flashcards-reference-page"><StudyCentralToolChrome active="cards" title="Flashcards" go={go} soundName={soundName} focusTimerLabel={focusTimerLabel} timerCanFinish={timerCanFinish} timerSeconds={timerSeconds} timerDurationSeconds={timerDurationSeconds} timerRunning={timerRunning} onToggleTimer={onToggleTimer} onResetTimer={onResetTimer} onBreak={onRequestBreak} manualBreakCount={manualBreakCount} manualBreakLimit={manualBreakLimit} sessions={bootstrap.sessions} goals={bootstrap.goals} selectedStudySessionId={selectedStudySessionId} onOpenStudySession={onOpenStudySession} onClearSelectedStudySession={onClearSelectedStudySession} onDeleteStudySession={onDeleteStudySession}/><section className="cards-tool-reference">
 <div className="cards-reference-hero"><div className="cards-reference-copy"><span className="reference-kicker">{customTopic || activeGoal?.subject || 'Your study material'}</span><h1>Flashcards<br/><em>for your review.</em></h1></div><img className="cards-reference-art" src="/flashcard-classical-bust.png" alt="Classical bust collage with a golden sun and navy star"/></div>
 {selectedPlannedSession?.isManualCalendarEvent && !selectedPlannedSession.materialId && <label className="manual-tool-material">Material for these flashcards<select value={manualMaterialId} onChange={(event) => setManualMaterialId(event.target.value)}><option value="">Choose analyzed material</option>{bootstrap.materials.filter((material) => material.status === 'ready').map((material) => <option key={material.id} value={material.id}>{material.title}</option>)}</select></label>}
 <CustomToolPrompt kind="flashcards" initialTopic={sessionTopic} onCreate={(topic) => void createCards(topic)} isGenerating={busy}/>
 {error && <GenerationError>{error}</GenerationError>}
 {busy && !deckCards.length ? <GenerationFeedback kind="flashcards" state="loading"/> : !deckCards.length ? <div className="flashcards-reference-shell cards-empty-state"><Brain/><h2>Create a deck from a topic or your materials</h2><p>Your cards are saved to the Library as soon as they are created.</p></div> : <>
 <GenerationFeedback kind="flashcards" state="success" count={deckCards.length}/>
 <section className="flashcards-reference-shell">
  <p className="cards-reference-hint">Tap the card to flip.</p>
  <div className="reference-deck-wrap">
   <img className="cards-paper-stack" src="/flashcard-paper-stack.png" alt="" aria-hidden="true"/>
   <span className="cards-deck-count">{finished ? deckCards.length : index + 1} / {deckCards.length}</span>
   {finished ? <div className="cards-finish-message" role="status" aria-live="polite"><CheckCircle2 aria-hidden="true"/><span className="reference-kicker">Review complete</span><small>{remembered} cards marked remembered | deck saved: {deckTitle}</small><button type="button" onClick={() => go('library')}>Open Library <ArrowRight aria-hidden="true"/></button></div>
    : current ? <RecallCard question={current.front} answer={current.back} revealed={flipped} number={index + 1} total={deckCards.length} onToggle={() => setFlipped((value) => !value)}/> : null}
  </div>
 </section>
 {!finished && <div className="cards-reference-controls flashcard-rating-controls"><button type="button" className="cards-previous" disabled={index === 0 || busy} onClick={() => { setIndex((value) => Math.max(0, value - 1)); setFlipped(false); }}>Previous</button>{!flipped ? <button type="button" className="cards-flip" onClick={() => setFlipped(true)}>Reveal <ArrowRight/></button> : <><button type="button" className="cards-previous" disabled={busy} onClick={() => void review('again')}>Again</button><button type="button" className="cards-previous" disabled={busy} onClick={() => void review('hard')}>Hard</button><button type="button" className="cards-flip" disabled={busy} onClick={() => void review('good')}>Good <ArrowRight/></button><button type="button" className="cards-flip" disabled={busy} onClick={() => void review('easy')}>Easy <Check/></button></>}</div>}
 <div className="cards-reference-progress" aria-label={`Flashcard ${finished ? deckCards.length : index + 1} of ${deckCards.length}`}><span><i style={{ width: `${((finished ? deckCards.length : index + 1) / deckCards.length) * 100}%` }}/></span><strong>{finished ? deckCards.length : index + 1} / {deckCards.length}</strong></div>
 </>}
 </section></Page>;
}

function LegacyCalendarScreen() {
 const [visibleMonth,setVisibleMonth]=useState(()=>{const now=new Date();return new Date(now.getFullYear(),now.getMonth(),1)});
 const [selectedDate,setSelectedDate]=useState(()=>new Date());
 const days=useMemo(()=>buildMonthGrid(visibleMonth.getFullYear(),visibleMonth.getMonth()),[visibleMonth]);
 const today=new Date();
 const isToday=(date:Date)=>date.getFullYear()===today.getFullYear()&&date.getMonth()===today.getMonth()&&date.getDate()===today.getDate();
 const selectedIsToday=isToday(selectedDate);
 const changeMonth=(amount:number)=>{const next=addCalendarMonths(visibleMonth,amount);setVisibleMonth(next);setSelectedDate(date=>new Date(next.getFullYear(),next.getMonth(),Math.min(date.getDate(),new Date(next.getFullYear(),next.getMonth()+1,0).getDate())))};
 return <Page className="study-calendar-page">
 <section className="calendar-intro">
 <div className="calendar-intro-copy">

 <h1>Study<br/><em>calendar.</em></h1>

 </div>
 <img className="calendar-collage" src="/collage-web/calendar-week-cutout.png" alt="" aria-hidden="true"/>
 </section>
 <section className="calendar-sheet" aria-label={`${formatCalendarMonth(visibleMonth)} calendar`}>
 <div className="calendar-head">
 <div>
 <button type="button" aria-label="Previous month" onClick={()=>changeMonth(-1)}><ChevronLeft/></button>
 <h2>{formatCalendarMonth(visibleMonth)}</h2>
 <button type="button" aria-label="Next month" onClick={()=>changeMonth(1)}><ChevronRight/></button>
 </div>
 <button type="button" className="calendar-today-button" onClick={()=>{const now=new Date();setVisibleMonth(new Date(now.getFullYear(),now.getMonth(),1));setSelectedDate(now)}}>Today</button>
 </div>
 <div className="weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><span key={day}>{day}</span>)}</div>
 <div className="month-grid">
 {days.map((day,index)=>{
 const date=day===null?null:new Date(visibleMonth.getFullYear(),visibleMonth.getMonth(),day);
 const label=date?formatCalendarDate(date):'Empty calendar day';
 const selected=!!date&&date.toDateString()===selectedDate.toDateString();
 return <button type="button" aria-label={label} aria-pressed={selected} key={index} onClick={()=>date&&setSelectedDate(date)} className={`${date&&isToday(date)?'today':''} ${selected?'selected':''} ${day===null?'outside':''}`}>
 <span>{day??''}</span>
 </button>;
 })}
 </div>
 </section>
 <section className="agenda-sheet" aria-label={`Study agenda for ${formatCalendarDate(selectedDate)}`}>
 <header className="agenda-sheet-head">
 <div><span>{formatCalendarDate(selectedDate)}</span><h2>{selectedIsToday?'Today':'Selected day'}</h2></div>
 </header>
 <div className="calendar-empty-state">
 <CalendarDays aria-hidden="true"/>
 <p>No StudyNous sessions are scheduled for this date.</p>
 <small>Personalized goals, material analysis, and adaptive reviews will appear here once Gemini API planning is integrated.</small>
 </div>
 <button type="button" className="calendar-add-goal" disabled title="Available after Gemini API integration"><Plus/>Plan a study goal with Gemini</button>
 </section>
 </Page>;
}

function CalendarScreen({ bootstrap, go, onCreated, onStartSession }: { bootstrap: AppBootstrap; go: (r: Route) => void; onCreated: () => Promise<AppBootstrap>; onStartSession: (session: StudySessionRecord) => Promise<void> }) {
 const [visibleMonth, setVisibleMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
 const [selectedDate, setSelectedDate] = useState(() => new Date());
 const [sessions, setSessions] = useState<StudySessionRecord[]>(() => explicitCalendarEventsOnly(bootstrap.sessions));
 const [deadlines, setDeadlines] = useState<AppBootstrap['goals']>(() => bootstrap.goals.filter((goal) => goal.status === 'active'));
 const activeGoals = useMemo(() => bootstrap.goals.filter((goal) => goal.status === 'active').slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [bootstrap.goals]);
 const [goalFilterId, setGoalFilterId] = useState('');
 const [loading, setLoading] = useState(false);
 const [startingSessionId, setStartingSessionId] = useState<string | null>(null);
 const [eventModalOpen, setEventModalOpen] = useState(false);
 const [savingEvent, setSavingEvent] = useState(false);
 const savingEventRef = useRef(false);
 const [eventTopic, setEventTopic] = useState('');
 const [eventDate, setEventDate] = useState('');
 const [eventTime, setEventTime] = useState('');
 const [eventDuration, setEventDuration] = useState<30 | 45 | 60 | 90>(45);
 const [eventType, setEventType] = useState<'review' | 'practice' | 'quiz' | 'flashcards' | 'teach_me' | 'general_study'>('general_study');
 const [error, setError] = useState('');
 const [syncNotice, setSyncNotice] = useState('');
 const days = useMemo(() => buildMonthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth()), [visibleMonth]);
 const today = new Date();
 const keyForDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
 const keyForTimestamp = (timestamp: string) => keyForDate(new Date(timestamp));
 const keyForSession = (session: StudySessionRecord) => session.isManualCalendarEvent && session.calendarDate ? session.calendarDate : keyForTimestamp(session.scheduledAt);
 const selectedKey = keyForDate(selectedDate);
 const selectedIsToday = selectedKey === keyForDate(today);
 const loadMonth = useCallback(async () => {
 const start = keyForDate(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1));
 const end = keyForDate(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0));
 setLoading(true);
 setError('');
 setSyncNotice('');
 try {
 const goalParam = goalFilterId ? `&goalId=${encodeURIComponent(goalFilterId)}` : '';
 const result = await api.get<{ sessions: AppBootstrap['sessions']; goals: AppBootstrap['goals'] }>(`/api/calendar?start=${start}&end=${end}${goalParam}`);
 setSessions(result.sessions);
 setDeadlines(result.goals);
 } catch {
 setSessions(explicitCalendarEventsOnly(bootstrap.sessions));
 setDeadlines(bootstrap.goals.filter((goal) => goal.status === 'active'));
 setSyncNotice('Saved study work is shown. Calendar sync could not refresh this month.');
 } finally {
 setLoading(false);
 }
 }, [visibleMonth, goalFilterId, bootstrap.sessions, bootstrap.goals]);
 useEffect(() => { void loadMonth(); }, [loadMonth]);
 useEffect(() => { setSessions((current) => {
 const manualSessions = explicitCalendarEventsOnly(bootstrap.sessions);
 const refreshedIds = new Set(manualSessions.map((session) => session.id));
 return [...manualSessions, ...current.filter((session) => !refreshedIds.has(session.id))];
 }); }, [bootstrap.sessions]);
 const changeMonth = (amount: number) => {
 const next = addCalendarMonths(visibleMonth, amount);
 setVisibleMonth(next);
 setSelectedDate((date) => new Date(next.getFullYear(), next.getMonth(), Math.min(date.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate())));
 };
 const visibleSessions = explicitCalendarEventsOnly(sessions).filter((session) => session.status !== 'cancelled');
 const visibleDeadlines = deadlines.filter((goal) => goal.deadline && (!goalFilterId || goal.id === goalFilterId));
 const daySessions = visibleSessions.filter((session) => keyForSession(session) === selectedKey);
 const dayGoals = visibleDeadlines.filter((goal) => goal.deadline?.slice(0, 10) === selectedKey);
 const markSession = async (id: string, status: 'complete' | 'miss') => {
 try {
 if (status === 'complete') {
 const selected = sessions.find((session) => session.id === id);
 if (selected?.status === 'planned') await api.post(`/api/study-sessions/${id}/start`, {});
 await api.post(`/api/study-sessions/${id}/complete`, { actualMinutes: 0 });
 } else await api.post(`/api/study-sessions/${id}/miss`, {});
 await onCreated();
 await loadMonth();
 } catch (cause) {
 setError(explainAccessError(cause));
 }
 };
 const startSession = async (session: StudySessionRecord) => {
 if (startingSessionId) return;
 setStartingSessionId(session.id);
 setError('');
 try { await onStartSession(session); }
 catch (cause) { setError(explainAccessError(cause)); }
 finally { setStartingSessionId(null); }
 };
 const openEventModal = () => {
 setError('');
 setEventTopic('');
 setEventDate(selectedKey);
 setEventTime('');
 setEventDuration(45);
 setEventType('general_study');
 setEventModalOpen(true);
 };
 const saveEvent = async (event: FormEvent<HTMLFormElement>) => {
 event.preventDefault();
 if (savingEventRef.current) return;
 savingEventRef.current = true;
 setSavingEvent(true);
 setError('');
 try {
 const [year, month, day] = eventDate.split('-').map(Number);
 const [hour = 12, minute = 0] = eventTime ? eventTime.split(':').map(Number) : [];
 const localDate = new Date(year, month - 1, day, hour, minute, 0, 0);
 const created = await api.post<{ session: StudySessionRecord }>('/api/calendar/events', {
 topic: eventTopic,
 date: eventDate,
 time: eventTime || null,
 scheduledAt: localDate.toISOString(),
 timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
 durationMinutes: eventDuration,
 type: eventType,
 });
 setSessions((current) => current.some((session) => session.id === created.session.id) ? current : [...current, created.session]);
 const [eventYear, eventMonth, eventDay] = eventDate.split('-').map(Number);
 setSelectedDate(new Date(eventYear, eventMonth - 1, eventDay));
 setVisibleMonth(new Date(eventYear, eventMonth - 1, 1));
 setEventModalOpen(false);
 const refreshed = await onCreated();
 setSessions((current) => {
 const saved = new Map([...current, ...refreshed.sessions, created.session].map((session) => [session.id, session]));
 return [...saved.values()];
 });
 } catch (cause) {
 setError(explainAccessError(cause));
 } finally {
 savingEventRef.current = false;
 setSavingEvent(false);
 }
 };
 const workTypeLabel = (session: StudySessionRecord) => session.workType ? ({ review: 'Review', practice: 'Practice', quiz: 'Quiz', flashcards: 'Flashcards', teach_me: 'Teach me', general_study: 'General study' }[session.workType]) : session.kind;
 return <Page className="study-calendar-page">
 <section className="calendar-intro"><div className="calendar-intro-copy"><h1>Study<br/><em>calendar.</em></h1></div><img className="calendar-collage" src="/collage-web/calendar-week-cutout.png" alt="" aria-hidden="true"/></section>
 <section className="calendar-sheet" aria-label={`${formatCalendarMonth(visibleMonth)} calendar`}>
 <div className="calendar-head"><div><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft/></button><h2>{formatCalendarMonth(visibleMonth)}</h2><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight/></button></div><button type="button" className="calendar-today-button" onClick={() => { const now = new Date(); setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDate(now); }}>Today</button></div>
 <label className="calendar-goal-filter"><span>Plan</span><select value={goalFilterId} onChange={(event) => setGoalFilterId(event.target.value)}><option value="">All active plans</option>{activeGoals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label>
 <div className="weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <span key={day}>{day}</span>)}</div>
 <div className="month-grid">{days.map((day, index) => {
 const date = day === null ? null : new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
 const key = date ? keyForDate(date) : '';
 const hasSessions = !!key && visibleSessions.some((session) => keyForSession(session) === key);
 const hasDeadline = !!key && visibleDeadlines.some((goal) => goal.deadline?.slice(0, 10) === key);
 const selected = key === selectedKey;
 const isToday = !!date && key === keyForDate(today);
 return <button type="button" aria-label={date ? `${formatCalendarDate(date)}${hasSessions ? ', study sessions' : ''}${hasDeadline ? ', goal deadline' : ''}` : 'Empty calendar day'} aria-pressed={selected} key={index} onClick={() => date && setSelectedDate(date)} className={`${isToday ? 'today' : ''} ${selected ? 'selected' : ''} ${day === null ? 'outside' : ''} ${hasSessions ? 'has-session' : ''} ${hasDeadline ? 'has-deadline' : ''}`}><span>{day ?? ''}</span>{(hasSessions || hasDeadline) && <i aria-hidden="true"/>}</button>;
 })}</div>
 <p className="calendar-key"><i className="session-key"/> Study session <i className="deadline-key"/> Goal deadline</p>
 </section>
 <section className="agenda-sheet" aria-label={`Added study work for ${formatCalendarDate(selectedDate)}`}>
 <header className="agenda-sheet-head"><div><span>{formatCalendarDate(selectedDate)}</span><h2>{selectedIsToday ? 'Today' : 'Scheduled work'}</h2></div></header>
 {syncNotice && <p className="calendar-sync-note" role="status">{syncNotice}</p>}
 {error && <p className="calendar-error" role="alert">{error}</p>}
 {loading ? <p className="calendar-loading" role="status">Loading calendar...</p> : <div className="calendar-session-list">
 {dayGoals.map((goal) => <article className="calendar-goal-item" key={goal.id}><Target/><span><small>DEADLINE | {goal.subject || 'Study goal'}</small><strong>{goal.title}</strong></span></article>)}
 {daySessions.map((session) => <article className="calendar-session-item calendar-session-open-row" key={session.id} role="button" tabIndex={0} onClick={() => void startSession(session)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); void startSession(session); } }}><time>{session.isManualCalendarEvent ? session.calendarTime || 'Any time' : new Date(session.scheduledAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</time><span className={`calendar-kind-dot ${session.kind}`}/><div><strong>{session.title}</strong><small>{session.estimatedMinutes} min · {workTypeLabel(session)} · {session.status.replace('_', ' ')}</small></div>{['planned','in_progress'].includes(session.status) && <span className="calendar-session-actions"><button type="button" onClick={(event) => { event.stopPropagation(); void markSession(session.id, 'complete'); }} aria-label={`Complete ${session.title}`} title="Complete session"><Check/></button>{!session.isManualCalendarEvent && <button type="button" onClick={(event) => { event.stopPropagation(); void markSession(session.id, 'miss'); }} aria-label={`Mark ${session.title} missed`} title="Mark missed"><X/></button>}</span>}</article>)}
 {!dayGoals.length && !daySessions.length && <div className="calendar-empty-state"><CalendarDays aria-hidden="true"/><p>{selectedIsToday ? 'Nothing added for this day yet.' : 'No study work on this date.'}</p><small>Use Add Study Work to add one session.</small></div>}
 </div>}
 <button type="button" className="calendar-add-goal" onClick={openEventModal}><Plus/>Add Study Work</button>
 </section>
 {eventModalOpen && createPortal(<div className="calendar-work-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingEvent) setEventModalOpen(false); }}><section className="calendar-work-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-work-title"><button type="button" className="calendar-work-close" aria-label="Close" disabled={savingEvent} onClick={() => setEventModalOpen(false)}><X/></button><span className="calendar-work-eyebrow"><CalendarDays/> Your calendar</span><h2 id="calendar-work-title">Add study work</h2><p>Choose one session to add to your calendar.</p><form onSubmit={(event) => void saveEvent(event)}>
 <label>What<input autoFocus required maxLength={180} value={eventTopic} onChange={(event) => setEventTopic(event.target.value)} placeholder="Topic or subject"/></label>
 <div className="calendar-work-fields"><label>Date<input type="date" required value={eventDate} onChange={(event) => setEventDate(event.target.value)}/></label><label>Time <span>Optional</span><input type="time" value={eventTime} onChange={(event) => setEventTime(event.target.value)}/></label></div>
 <label>Duration<select value={eventDuration} onChange={(event) => setEventDuration(Number(event.target.value) as 30 | 45 | 60 | 90)}>{[30,45,60,90].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
 <label>Type<select value={eventType} onChange={(event) => setEventType(event.target.value as typeof eventType)}><option value="review">Review</option><option value="practice">Practice</option><option value="quiz">Quiz</option><option value="flashcards">Flashcards</option><option value="teach_me">Teach Me</option><option value="general_study">General Study</option></select></label>
 {error && <p className="calendar-work-error" role="alert">{error}</p>}
 <div className="calendar-work-actions"><button type="button" disabled={savingEvent} onClick={() => setEventModalOpen(false)}>Cancel</button><button type="submit" disabled={savingEvent || !eventTopic.trim()}>{savingEvent ? 'Saving...' : 'Save to calendar'} <ArrowRight/></button></div>
 </form></section></div>, document.body)}
 </Page>;
}

function LegacyLibraryScreen({go}:{go:(r:Route)=>void}) {
 const docs=[['Biology - Cell Systems','2 files | studied today','blue'],['History - Industrialisation','4 files | 2 days ago','aqua'],['Mathematics - Functions','3 files | 5 days ago','peach'],['Chemistry - Bonding','1 file | 1 week ago','mint']];
 const [savedDecks]=useState(()=>getSavedFlashcardDecks(window.localStorage));
 return <Page><div className="section-header"><div><Pill tone="soft"><Library size={14}/> Your materials</Pill><h1>Everything you've learned,<br/><em>still connected.</em></h1></div><PrimaryButton onClick={()=>go('setup')}><Plus/>New session</PrimaryButton></div><div className="library-toolbar"><label><Search/><input aria-label="Search library" placeholder="Search subjects, notes, sessions..."/></label><button aria-label="Filter library"><Settings2/>Filter</button></div><div className="library-grid">
 {savedDecks.map(deck=><motion.button key={deck.id} className="library-card" whileHover={{y:-4}} whileTap={{scale:.985}} onClick={()=>{selectSavedFlashcardDeck(deck.id,window.localStorage);go('cards')}}><div className="folder-visual blue"><Brain/><span/><i/></div><Pill>Saved flashcards</Pill><h3>{deck.title}</h3><p>{deck.cards.length} cards | ready to revise</p><div><span>Review this set</span><ArrowRight/></div></motion.button>)}
 {docs.map((d,i)=><motion.button key={d[0]} className="library-card" whileHover={{y:-4}} whileTap={{scale:.985}} onClick={()=>go('session')}><div className={`folder-visual ${d[2]}`}><FileText/><span/><i/></div><Pill>{i===0?'Active':'Collection'}</Pill><h3>{d[0]}</h3><p>{d[1]}</p><div><span>{[8,5,7,4][i]} concepts</span><ArrowRight/></div></motion.button>)}
 </div></Page>;
}

function LibraryScreen({ go, bootstrap, refresh, accountStorage }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap>; accountStorage: FlashcardStorage }) {
 type SavedQuiz = { id: string; title: string; createdAt: string; questionCount: number; studySessionId: string | null };
 const [query, setQuery] = useState('');
 const [filter, setFilter] = useState<LibraryFilter>('all');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [savedQuizzes, setSavedQuizzes] = useState<SavedQuiz[]>([]);
 const [quizzesLoading, setQuizzesLoading] = useState(true);
 const [quizError, setQuizError] = useState('');
 const inputRef = useRef<HTMLInputElement>(null);
 useEffect(() => {
  let active = true;
  void api.get<{ quizzes: SavedQuiz[] }>('/api/quizzes')
   .then(({ quizzes }) => { if (active) setSavedQuizzes(quizzes); })
   .catch((cause) => { if (active) setQuizError(explainAccessError(cause)); })
   .finally(() => { if (active) setQuizzesLoading(false); });
  return () => { active = false; };
 }, []);
 const filteredMaterials = filterLibraryMaterials(bootstrap.materials, query, filter);
 const filteredDecks = filter === 'notes' || filter === 'documents' || filter === 'quizzes' ? [] : filterLibraryDecks(bootstrap.decks, query);
 const normalizedQuizQuery = query.trim().toLocaleLowerCase();
 const filteredQuizzes = filter === 'all' || filter === 'quizzes'
  ? savedQuizzes.filter((quiz) => !normalizedQuizQuery || quiz.title.toLocaleLowerCase().includes(normalizedQuizQuery))
  : [];
 const uploadFiles = async (files: FileList | null) => {
 if (!files?.length) return;
 setBusy(true);
 setError('');
 try {
 for (const file of Array.from(files)) await api.uploadMaterial(file);
 await refresh();
 } catch (cause) {
 setError(explainAccessError(cause));
 await refresh().catch(() => undefined);
 } finally {
 setBusy(false);
 if (inputRef.current) inputRef.current.value = '';
 }
 };
 const openMaterial = async (id: string) => {
 try {
 const result = await api.get<{ url: string }>(`/api/materials/${id}/download`);
 window.open(result.url, '_blank', 'noopener,noreferrer');
 } catch (cause) {
 setError(explainAccessError(cause));
 }
 };
 const removeMaterial = async (id: string) => {
 try {
 await api.delete(`/api/materials/${id}`);
 await refresh();
 } catch (cause) {
 setError(explainAccessError(cause));
 }
 };
 const openSavedQuiz = (id: string) => {
  try {
   window.sessionStorage.setItem(pendingSavedQuizStorageKey, id);
   go('quiz');
  } catch {
   setError('This browser could not open the saved quiz.');
  }
 };
 const categories: { id: LibraryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'documents', label: 'Documents' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quizzes', label: 'Quizzes' },
 ];
 const hasResults = filteredMaterials.length + filteredDecks.length + filteredQuizzes.length > 0;
 return <Page className="library-catalog-page">
 <header className="library-editorial">
  <h1>Library</h1>
  <button type="button" className="library-add-action" disabled={busy} onClick={() => inputRef.current?.click()}>
   <Plus size={17}/><span>{busy ? 'Adding' : 'Add material'}</span>
  </button>
 </header>
 <input ref={inputRef} hidden type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md" onChange={(event) => void uploadFiles(event.target.files)}/>
 <div className="library-catalog-tools">
  <label className="library-search-field"><Search size={17}/><input aria-label="Search library" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your library"/></label>
 </div>
 <div className="library-category-list" role="group" aria-label="Filter library">
  {categories.map((category) => <button type="button" key={category.id} aria-pressed={filter === category.id} className={filter === category.id ? 'is-active' : ''} onClick={() => setFilter(category.id)}>{category.label}</button>)}
 </div>
 {error && <p className="library-error" role="alert">{error}</p>}
 {filteredMaterials.length > 0 && <section className="library-catalog-section" aria-labelledby="library-materials-title">
  <div className="library-section-heading"><h2 id="library-materials-title">Materials</h2><span className="library-section-count">{filteredMaterials.length}</span></div>
  <div className="library-material-list">
 {filteredMaterials.map((material) => {
    const fileType = material.originalName.split('.').pop()?.toUpperCase() || 'FILE';
    const materialKind = getLibraryMaterialKind(material);
    const MaterialIcon = materialKind === 'image' ? FileImage : materialKind === 'note' ? NotebookPen : FileText;
    const materialTypeLabel = materialKind === 'image' ? 'Image note' : materialKind === 'note' ? 'Written note' : `${fileType} document`;
    const statusLabel = material.status === 'ready' ? 'Ready to study' : material.status === 'processing' ? 'Analyzing' : material.status === 'failed' ? 'Needs attention' : 'Uploaded';
    return <article key={material.id} className={`library-material-card ${materialKind}`}>
     <div className="library-material-card-head">
      <span className={`library-material-art ${materialKind}`} aria-hidden="true"><MaterialIcon size={21}/></span>
      <span className={`library-type-label ${materialKind}`}>{materialTypeLabel}</span>
      <button type="button" className="library-material-delete" aria-label={`Delete ${material.title}`} onClick={() => void removeMaterial(material.id)}><Trash2 size={16}/></button>
     </div>
     <h3 className="library-material-title" title={material.title}>{cleanUiText(material.title)}</h3>
     <p className={`library-material-state ${material.status}`}><i aria-hidden="true"/>{statusLabel}</p>
     <div className="library-material-card-actions">
      <button type="button" className="library-material-open" onClick={() => void openMaterial(material.id)}>Open material <ArrowRight size={16}/></button>
      {material.status === 'ready' && material.summary && <details className="library-summary-details"><summary>Read summary</summary><p>{cleanUiText(material.summary)}</p></details>}
     </div>
    </article>;
 })}
  </div>
 </section>}
 {filteredDecks.length > 0 && <section className="library-catalog-section" aria-labelledby="library-decks-title">
  <div className="library-section-heading"><h2 id="library-decks-title">Flashcards</h2><span className="library-section-count">{filteredDecks.length}</span></div>
  <div className="library-deck-collection">
    {filteredDecks.map((deck) => <motion.button type="button" key={deck.id} className="library-deck-item" whileTap={{ scale: .99 }} onClick={() => { selectSavedFlashcardDeck(deck.id, accountStorage); go('cards'); }}>
    <span className="library-deck-art" aria-hidden="true"><Brain size={23}/></span>
    <span className="library-deck-copy"><strong>{cleanUiText(deck.title)}</strong><small>{deck.cardCount} cards · {deck.dueCount ? `${deck.dueCount} due` : 'all caught up'}</small><span className="library-deck-link">Review set <ArrowRight size={15}/></span></span>
   </motion.button>)}
  </div>
 </section>}
 {filteredQuizzes.length > 0 && <section className="library-catalog-section" aria-labelledby="library-quizzes-title">
  <div className="library-section-heading"><h2 id="library-quizzes-title">Quizzes</h2><span className="library-section-count">{filteredQuizzes.length}</span></div>
  <div className="library-deck-collection library-quiz-collection">
   {filteredQuizzes.map((quiz) => <motion.button type="button" key={quiz.id} className="library-deck-item library-quiz-item" aria-label={`Open saved quiz ${quiz.title}`} whileTap={{ scale: .99 }} onClick={() => openSavedQuiz(quiz.id)}>
    <span className="library-deck-art quiz" aria-hidden="true"><Target size={22}/></span>
    <span className="library-deck-copy"><strong>{cleanUiText(quiz.title)}</strong><small>{quiz.questionCount} questions | {new Date(quiz.createdAt).toLocaleDateString()}</small><span className="library-deck-link">Open quiz <ArrowRight size={15}/></span></span>
   </motion.button>)}
  </div>
 </section>}
 {quizzesLoading && !hasResults && <div className="library-empty" role="status"><p>Loading saved quizzes...</p></div>}
 {filter === 'quizzes' && quizError && <p className="library-error" role="alert">{quizError}</p>}
 {!hasResults && !quizzesLoading && !(filter === 'quizzes' && quizError) && <div className="library-empty" role="status"><p>{query ? 'No results. Try another search.' : filter === 'flashcards' ? 'No flashcards yet.' : filter === 'quizzes' ? 'No saved quizzes yet.' : 'Your library is empty.'}</p>{filter === 'quizzes' && !query ? <button type="button" onClick={() => go('quiz')}><Plus size={16}/> Create a quiz</button> : query || filter !== 'all' ? <button type="button" onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</button> : <button type="button" onClick={() => inputRef.current?.click()}><Plus size={16}/> Add material</button>}</div>}
 </Page>;
}

function SoundScreen({go,active,playing,volume,onPlay,onStop,onSelectSound,onVolumeChange}:{
 go:(r:Route)=>void;
 active:number;
 playing:boolean;
 volume:number;
 onPlay:(index:number)=>void;
 onStop:()=>void;
 onSelectSound:(index:number)=>void;
 onVolumeChange:(volume:number)=>void;
}) {
 const sounds=focusSoundOptions;
 return <Page className="reference-sounds-page">
 <div className="subnav sound-reference-nav"><button className="back" onClick={()=>go('home')}><ArrowLeft/>Home</button><Pill tone="soft"><Headphones size={14}/> Focus sound library</Pill><span/></div>
 <section className="sound-layout sound-reference-layout">
 <header className="sound-reference-intro">
 <div className="sound-reference-title">
 <h1>Choose a<br/><em>focus sound.</em></h1>
 </div>
 <img src="/collage-web/focus-sounds-headphones-cutout.png" alt="" aria-hidden="true"/>
 </header>
 <section className={`sound-stage sound-reference-stage tone-${sounds[active].tone}`} aria-label={`${sounds[active].name} sound controls`}>
 <div className={`sound-sphere sound-sphere-${sounds[active].tone}`} aria-hidden="true"><div/><span/><i/></div>
 <div className="sound-selected-copy"><span className="eyebrow">Now selected</span><h2>{sounds[active].name}</h2></div>
 <PrimaryButton className="sound-main" onClick={()=>playing?onStop():onPlay(active)}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{playing?'Pause sound':'Play sound'}</PrimaryButton>
 <label className="volume-control"><Volume2/><input aria-label="Sound volume" type="range" min="0" max="100" value={volume} onChange={e=>onVolumeChange(+e.target.value)}/><span>{volume}%</span></label>
 </section>
 <section className="sound-list sound-reference-list">
 <div className="card-head"><div><h3>Available sounds</h3></div></div>
 {sounds.map((sound,i)=><button type="button" key={sound.name} aria-pressed={active===i} className={active===i?'active':''} onClick={()=>onSelectSound(i)}>
 <span className={`sound-dot ${sound.tone}`} aria-hidden="true"/>
 <span className="sound-reference-label"><strong>{sound.name}</strong></span>
 <span className="tiny-wave" aria-hidden="true">{[2,5,8,4,7,3].map((x,n)=><i key={n} style={{height:8+x*2}}/>)}</span>
 {active===i&&<Check aria-hidden="true"/>}
 </button>)}
 </section>
 </section>
 </Page>
}

function LegacyProgressScreen({go}:{go:(r:Route)=>void}) { return <Page><div className="profile-hero"><div className="profile-orb"><img src={avatarSourceFor(readProfileIdentity().avatarId)} alt=""/><span/></div><div><Pill tone="success"><Flame size={14}/> 6 day rhythm</Pill><h1>Study<br/><em>progress.</em></h1></div></div><div className="progress-grid"><div className="glass-card stat-large"><span className="eyebrow">Deep focus | September</span><strong>14h <em>26m</em></strong><div className="monthly-bars">{[28,42,31,58,45,63,69,56,72,84,64,92].map((x,i)=><span key={i}><motion.i initial={{height:0}} animate={{height:`${x}%`}} transition={{delay:i*.04,duration:.65}}/></span>)}</div><p><Zap/> 18% more consistent than last month</p></div><div className="glass-card understanding"><div className="card-head"><div><span className="eyebrow">Understanding</span><h3>Topics strengthening</h3></div><Brain/></div>{[['Cell systems',88],['Industrialisation',72],['Functions',64]].map(([x,n])=><div className="topic-row" key={x}><span><strong>{x}</strong><small>{n}% secure</small></span><i><b style={{width:`${n}%`}}/></i></div>)}</div><div className="glass-card reflection"><Sparkles/><span className="eyebrow">Your pattern</span><h3>You retain more when you quiz before reviewing flashcards.</h3><p>StudyNous will keep that order in future sessions.</p></div><button className="start-card" onClick={()=>go('setup')}><Orb compact/><span><strong>Start today's session</strong></span><ArrowRight/></button></div></Page> }

function ProgressScreen({ go, refresh, identity, onEditIdentity }: { go: (r: Route) => void; refresh: () => Promise<AppBootstrap>; identity: ProfileIdentity; onEditIdentity: () => void }) {
 type ProgressData = { topics: ProfileMasteryTopic[]; dueFlashcards: number };
 const [data, setData] = useState<ProgressData | null>(null);
 const [error, setError] = useState('');
 const [showAllTopics, setShowAllTopics] = useState(false);
 useEffect(() => { let active = true; api.get<ProgressData>('/api/progress').then((result) => { if (active) setData(result); }).catch((cause: unknown) => { if (active) setError(explainAccessError(cause)); }); return () => { active = false; }; }, [refresh]);
 const practicedTopics = consolidateMasteryTopics(data?.topics ?? [])
  .filter((topic) => topic.attempts > 0)
  .sort((first, second) => first.mastery - second.mastery || first.title.localeCompare(second.title));
 const visibleTopics = showAllTopics ? practicedTopics : practicedTopics.slice(0, 5);
 const isLoading = !data && !error;
 return <Page className="profile-dashboard-page">
  <header className="profile-dashboard-header">
   <button type="button" className="profile-dashboard-avatar" onClick={onEditIdentity} aria-label={`Edit profile for ${identity.displayName}`}><img src={avatarSourceFor(identity.avatarId)} alt=""/></button>
   <div className="profile-dashboard-intro"><h1>Profile</h1><p>{identity.displayName}</p></div>
   <button type="button" className="profile-edit-action" onClick={onEditIdentity}><Pencil size={15}/> Edit</button>
  </header>
  {error && <p className="profile-dashboard-error" role="alert">{error}</p>}
  <section className="profile-learning-section" aria-labelledby="profile-learning-title">
   <div className="profile-learning-heading"><div><span>YOUR LEARNING</span><h2 id="profile-learning-title">Topics</h2></div><Brain size={21} aria-hidden="true"/></div>
   <p className="profile-learning-intro">See what feels solid and what needs another look.</p>
   {isLoading ? <div className="profile-topic-loading" aria-busy="true" aria-label="Loading topics"><i/><i/><i/></div>
    : practicedTopics.length ? <div className="profile-topic-list">
      {visibleTopics.map((topic) => {
       const status = getProfileTopicStatus(topic);
       const mastery = Math.round(Math.max(0, Math.min(1, topic.mastery)) * 100);
       const statusClass = status.toLowerCase().replaceAll(' ', '-');
       const TopicIcon = status === 'Needs practice' ? RotateCcw : status === 'Building' ? BookOpen : CheckCircle2;
       return <article className={`profile-topic-row ${statusClass}`} key={topic.id}>
        <span className={`profile-topic-icon ${statusClass}`} aria-hidden="true"><TopicIcon size={17}/></span>
        <div className="profile-topic-content">
         <div className="profile-topic-heading"><strong title={topic.title}>{cleanUiText(topic.title)}</strong><span className={`profile-topic-status ${statusClass}`}>{status}</span></div>
         <div className="profile-mastery-track" role="progressbar" aria-label={`${topic.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={mastery} aria-valuetext={status}><span style={{ width: `${mastery}%` }}/></div>
        </div>
       </article>;
      })}
      {practicedTopics.length > 5 && <button type="button" className="profile-show-topics" aria-expanded={showAllTopics} onClick={() => setShowAllTopics((value) => !value)}>{showAllTopics ? 'Show fewer' : 'Show all topics'} <ArrowRight size={15}/></button>}
     </div>
    : error ? null : <div className="profile-learning-empty"><p>Topics appear here after your first quiz or flashcard review.</p></div>}
  </section>
  {data?.dueFlashcards ? <button type="button" className="profile-review-action" onClick={() => go('cards')}><span className="profile-review-icon"><Brain size={19}/></span><span><strong>Flashcards to review</strong><small>{data.dueFlashcards} ready now</small></span><ArrowRight size={17}/></button> : null}
  <button type="button" className="profile-start-session" onClick={() => go('setup')}><span>Start a study session</span><ArrowRight size={18}/></button>
 </Page>;
}

function explainAccessError(error: unknown) {
 if (error instanceof ApiClientError) {
 if (error.code === 'DATABASE_UNAVAILABLE') return 'The Neon database is not ready yet. Please try again shortly.';
 return error.message;
 }
 return 'StudyNous could not reach its Neon service. Check your connection and try again.';
}

function clearStudyNousSessionStorage() {
 try {
  for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
   const key = window.sessionStorage.key(index);
   if (key?.startsWith('studynous:')) window.sessionStorage.removeItem(key);
  }
 } catch { /* Tab storage is optional and contains no server records. */ }
}

export default function App() {
 const [authReady, setAuthReady] = useState(false);
 const [accountEmail, setAccountEmail] = useState('');
 const [accountId, setAccountId] = useState('');
 const refreshAuth = useCallback(async () => {
  if (!authClient) { setAccountEmail(''); setAccountId(''); setAuthReady(true); return; }
  try {
   const result = await authClient.getSession();
   if (result.error) throw new Error(result.error.message);
   const user = result.data?.user;
   if (result.data?.session?.token && user?.email && user.id) { setAccountEmail(user.email); setAccountId(user.id); }
   else { setAccountEmail(''); setAccountId(''); }
  } catch {
   setAccountEmail('');
   setAccountId('');
  } finally {
   setAuthReady(true);
  }
 }, []);
 useEffect(() => { void refreshAuth(); }, [refreshAuth]);
 useEffect(() => {
  const requireSignIn = () => { clearStudyNousSessionStorage(); setAccountEmail(''); setAccountId(''); };
  window.addEventListener('studynous:auth-required', requireSignIn);
  return () => window.removeEventListener('studynous:auth-required', requireSignIn);
 }, []);
 const signOut = useCallback(async () => {
  try { await authClient?.signOut(); clearStudyNousSessionStorage(); setAccountEmail(''); setAccountId(''); } catch { /* Keep the signed-in app visible until the server confirms sign-out. */ }
 }, []);
 const finishAccountDeletion = useCallback(() => {
  try { clearAccountStorage(window.localStorage, accountId); } catch { /* The account is already deleted on the server. */ }
  clearStudyNousSessionStorage();
  setAccountEmail('');
  setAccountId('');
 }, [accountId]);
 if (!authReady) return <main className="study-auth-loading" role="status">Opening your private study space…</main>;
 if (!accountEmail) return <AuthScreen onSignedIn={refreshAuth}/>;
 return <StudyNousApp key={accountId} accountId={accountId} accountEmail={accountEmail} onSignOut={() => void signOut()} onAccountDeleted={finishAccountDeletion}/>;
}

function StudyNousApp({ accountId, accountEmail, onSignOut, onAccountDeleted }: { accountId: string; accountEmail: string; onSignOut: () => void; onAccountDeleted: () => void }) {
 const [appData, setAppData] = useState<AppBootstrap|null>(null);
 const accountStorage = useMemo(() => createAccountStorage(window.localStorage, accountId), [accountId]);
 const [profileIdentity, setProfileIdentity] = useState<ProfileIdentity>(() => readProfileIdentity(accountStorage));
 const [profileIdentityOpen, setProfileIdentityOpen] = useState(false);
 const [startupStatus, setStartupStatus] = useState<'loading'|'ready'|'error'>('loading');
 const [startupError, setStartupError] = useState('');
 const refreshBootstrap = useCallback(async () => {
 const data = await api.get<AppBootstrap>('/api/bootstrap');
 setAppData(data);
 return data;
 }, []);
 useEffect(() => {
 let active = true;
 refreshBootstrap().then((data) => {
 if (active) { setAppData(data); setStartupStatus('ready'); }
 }).catch((error: unknown) => {
 if (active) { setStartupError(explainAccessError(error)); setStartupStatus('error'); }
 });
 return () => { active = false; };
 }, [refreshBootstrap]);
 const retryStartup = () => {
 setStartupStatus('loading');
 setStartupError('');
 void refreshBootstrap().then(() => setStartupStatus('ready')).catch((error: unknown) => {
 setStartupError(explainAccessError(error));
 setStartupStatus('error');
 });
 };
 const openProfileIdentity = useCallback(() => setProfileIdentityOpen(true), []);
 const closeProfileIdentity = useCallback(() => setProfileIdentityOpen(false), []);
 const updateProfileAvatar = useCallback((avatarId: ProfileAvatarId) => {
  const next = { ...profileIdentity, avatarId };
  setProfileIdentity(next);
  persistProfileIdentity(next, accountStorage);
 }, [accountStorage, profileIdentity]);
 const saveProfileName = useCallback((displayName: string) => {
  const next = { ...profileIdentity, displayName: normalizeDisplayName(displayName) };
  if (!next.displayName) return;
  setProfileIdentity(next);
  persistProfileIdentity(next, accountStorage);
 }, [accountStorage, profileIdentity]);
  const [route,setRoute]=useState<Route>(()=>{const candidate=new URLSearchParams(window.location.search).get('route'); return isAppRoute(candidate)?candidate:'home'}); const [tasks,setTasks]=useState<Task[]>([]);
  const routeRef = useRef(route);
  routeRef.current = route;
  const routeHistoryIndex = useRef(0);
  useEffect(() => {
    const currentState = window.history.state as Partial<AppRouteHistoryState> | null;
    if (currentState && isAppRoute(currentState.studyNousRoute) && Number.isInteger(currentState.studyNousIndex)) {
      routeHistoryIndex.current = currentState.studyNousIndex!;
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set('route', routeRef.current);
      window.history.replaceState({ studyNousRoute: routeRef.current, studyNousIndex: 0 } satisfies AppRouteHistoryState, '', url);
    }
    const onPopState = (event: PopStateEvent) => {
      const urlRoute = new URLSearchParams(window.location.search).get('route');
      const entry = resolveRouteHistoryEntry(event.state, urlRoute, isAppRoute, 'home');
      routeHistoryIndex.current = entry.studyNousIndex;
      setFocusPrompt((candidate) => candidate && candidate.destination !== entry.studyNousRoute ? null : candidate);
      setRoute(entry.studyNousRoute);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
 const [selectedStudySessionId, setSelectedStudySessionId] = useState<string | null>(null);
 const [planGoalId, setPlanGoalId] = useState<string | null>(null);
 const [focusPrompt, setFocusPrompt] = useState<{ sessionId: string; destination: Route; defaultMinutes: number; stage: 'pending' | 'open' } | null>(null);
 const [focusCompletionOpen, setFocusCompletionOpen] = useState(false);
 const [focusCompletionSaving, setFocusCompletionSaving] = useState(false);
 const [focusCompletionError, setFocusCompletionError] = useState('');
 const [focusCompletedSessionId, setFocusCompletedSessionId] = useState<string | null>(null);
 const [focusCompletedMinutes, setFocusCompletedMinutes] = useState(0);
 const [autoStartPlanTool, setAutoStartPlanTool] = useState<{ sessionId: string; tool: 'quiz' | 'cards' } | null>(null);
 const consumeAutoStartPlanTool = useCallback((sessionId: string) => {
 setAutoStartPlanTool((current) => current?.sessionId === sessionId ? null : current);
 }, []);
 useEffect(() => { if (appData) setTasks(sessionsToTasks(appData.sessions, appData.topics)); }, [appData]);
 const [timerSeconds,setTimerSeconds]=useState(25*60); const [timerRunning,setTimerRunning]=useState(false);
 const [focusSession, setFocusSession] = useState<FocusSessionRecord | null>(null);
 const [studyBreak, setStudyBreak] = useState<StudyBreakState | null>(null);
 const [manualBreakCounts, setManualBreakCounts] = useState<Record<string, number>>(() => readStoredNumberMap(MANUAL_BREAK_COUNTS_KEY, accountStorage));
 const [breakError, setBreakError] = useState('');
 const automaticReminderPending = useRef(false);
 const [focusError, setFocusError] = useState('');
 const clearFocusError = useCallback(() => setFocusError(''), []);
 const selectedStudySession = appData?.sessions.find((session) => session.id === selectedStudySessionId);
 const focusTask = selectedStudySession
 ? selectedStudySession.status === 'in_progress' || selectedStudySession.status === 'planned'
 ? taskForSession(tasks, selectedStudySession.id)
 : undefined
 : nextTaskForGoal(tasks, latestActiveGoalId(appData?.goals ?? []));
 const focusTaskRecord = appData?.sessions.find((session) => session.id === focusTask?.id);
 const currentFocusGoalId = latestActiveGoalId(appData?.goals ?? []);
 const focusGoal = appData?.goals.find((goal) => goal.id === focusTaskRecord?.goalId) ?? appData?.goals.find((goal) => goal.id === currentFocusGoalId);
 const defaultFocusDurationSeconds = focusDurationSeconds(focusTask?.minutes, focusGoal?.minutesPerDay);
 const focusTimerSession = appData?.sessions.find((session) => session.id === focusSession?.studySessionId) ?? selectedStudySession;
 const focusTimerTask = focusTimerSession ? taskForSession(tasks, focusTimerSession.id) : focusTask;
 const focusTimerGoal = appData?.goals.find((goal) => goal.id === focusTimerSession?.goalId) ?? focusGoal;
 const focusTimerLabel = [focusTimerGoal?.subject, focusSession?.planStepTitle ?? focusTimerTask?.title ?? focusTimerSession?.title].filter(Boolean).join(' · ') || 'Study session';
 const timerDurationSeconds = focusSession?.plannedSeconds ?? defaultFocusDurationSeconds;
 useEffect(() => {
 if (!focusSession && !timerRunning) setTimerSeconds(defaultFocusDurationSeconds);
 }, [defaultFocusDurationSeconds, focusSession, timerRunning]);
 const focusLoaded = useRef(false);
 const focusCompletionRequested = useRef(false);
 useEffect(() => {
 if (startupStatus !== 'ready' || focusLoaded.current) return;
 focusLoaded.current = true;
 api.get<{ focusSession: FocusSessionRecord | null }>('/api/focus-sessions/active').then(({ focusSession: active }) => {
 if (!active || (active.status !== 'running' && active.status !== 'paused')) return;
 setFocusSession(active);
 focusCompletionRequested.current = false;
 setTimerSeconds(remainingFocusSeconds({ ...active, status: active.status }));
 setTimerRunning(active.status === 'running');
 }).catch((cause: unknown) => setFocusError(explainAccessError(cause)));
 }, [startupStatus]);
 useEffect(() => {
 if (!focusPrompt || focusPrompt.stage !== 'pending' || route !== focusPrompt.destination || selectedStudySessionId !== focusPrompt.sessionId) return;
 let current = true;
 const timeout = window.setTimeout(() => {
 api.get<{ hasStarted: boolean }>(`/api/focus-sessions/study-session/${encodeURIComponent(focusPrompt.sessionId)}`).then(({ hasStarted }) => {
 if (!current) return;
 if (hasStarted) {
  markFocusPromptHandled(focusPrompt.sessionId, accountStorage);
 setFocusPrompt((candidate) => candidate?.sessionId === focusPrompt.sessionId ? null : candidate);
 }
 else {
 setFocusPrompt((candidate) => candidate?.sessionId === focusPrompt.sessionId ? { ...candidate, stage: 'open' } : candidate);
 }
  }).catch(() => {
  if (!current) return;
  // A failed history lookup must not hide the only chance to start the timer.
  // The start action reports its own error if the timer endpoint is unavailable.
  setFocusPrompt((candidate) => candidate?.sessionId === focusPrompt.sessionId ? { ...candidate, stage: 'open' } : candidate);
 });
 }, 3000);
 return () => { current = false; window.clearTimeout(timeout); };
 }, [accountStorage, focusPrompt, route, selectedStudySessionId]);
 useEffect(() => {
 if (!timerRunning || !focusSession || focusSession.status !== 'running') return;
 const runningSession = focusSession;
 const tick = () => setTimerSeconds(remainingFocusSeconds({ ...runningSession, status: 'running' }));
 tick();
 const interval = window.setInterval(tick, 1000);
 return () => window.clearInterval(interval);
 }, [timerRunning, focusSession]);
 const startFocusTimer = useCallback(async (plannedSeconds = defaultFocusDurationSeconds, studySessionId: string | null | undefined = focusTaskRecord?.status === 'in_progress' ? focusTaskRecord.id : undefined, planStepId: string | null = studySessionId ? focusTaskRecord?.planStepId ?? null : null): Promise<boolean> => {
 if (focusSession && (focusSession.status === 'running' || focusSession.status === 'paused')) {
  setFocusError('Finish the current focus timer before starting another.');
  return false;
 }
 setFocusError('');
 try {
 const result = await api.post<{ focusSession: FocusSessionRecord }>('/api/focus-sessions', { studySessionId, planStepId: planStepId ?? undefined, plannedSeconds });
 setFocusSession(result.focusSession);
 focusCompletionRequested.current = false;
 setTimerSeconds(result.focusSession.plannedSeconds);
 setTimerRunning(true);
 void refreshBootstrap().catch((cause: unknown) => setFocusError(explainAccessError(cause)));
 return true;
 } catch (cause) {
 setFocusError(explainAccessError(cause));
 return false;
 }
 }, [defaultFocusDurationSeconds, focusTaskRecord, focusSession, refreshBootstrap]);
 const finishFocusTimer = useCallback(async (reachedZero = false) => {
 if (!focusSession || focusSession.status === 'completed' || focusCompletionRequested.current) return;
 focusCompletionRequested.current = true;
 setTimerRunning(false);
 setFocusCompletionError('');
 const focusedSeconds = reachedZero ? focusSession.plannedSeconds : Math.max(focusSession.focusedSeconds, focusSession.plannedSeconds - timerSeconds);
 try {
 const result = await api.patch<{ focusSession: FocusSessionRecord }>(`/api/focus-sessions/${focusSession.id}`, { status: 'completed', focusedSeconds });
 setFocusSession(result.focusSession);
 setTimerSeconds(reachedZero ? 0 : timerSeconds);
 setFocusCompletedSessionId(result.focusSession.studySessionId ?? null);
 setFocusCompletedMinutes(Math.floor(focusedSeconds / 60));
 setFocusCompletionOpen(true);
 } catch (cause) {
 focusCompletionRequested.current = false;
 setFocusError(explainAccessError(cause));
 }
 }, [focusSession, timerSeconds]);
 useEffect(() => {
 if (timerSeconds !== 0 || !focusSession || !timerRunning || focusCompletionRequested.current) return;
 void finishFocusTimer(true);
 }, [timerSeconds, focusSession, timerRunning, finishFocusTimer]);
 const toggleTimer=useCallback(async()=>{
 if (!focusSession || focusSession.status === 'completed' || focusSession.status === 'abandoned') {
 if (timerSeconds > 0) await startFocusTimer();
 return;
 }
 setFocusError('');
 try {
 if (timerRunning) {
 const elapsed = Math.max(focusSession.focusedSeconds, focusSession.plannedSeconds - timerSeconds);
 const result = await api.patch<{ focusSession: FocusSessionRecord }>(`/api/focus-sessions/${focusSession.id}`, { status: 'paused', focusedSeconds: elapsed });
 setFocusSession(result.focusSession); setTimerRunning(false);
 } else {
 const result = await api.patch<{ focusSession: FocusSessionRecord }>(`/api/focus-sessions/${focusSession.id}`, { status: 'running', focusedSeconds: focusSession.focusedSeconds });
 setFocusSession(result.focusSession); setTimerRunning(true);
 }
 } catch (cause) { setFocusError(explainAccessError(cause)); }
 }, [focusSession, timerRunning, timerSeconds, startFocusTimer]);
 const pauseFocusTimerForBreak = useCallback(async () => {
 if (!timerRunning || !focusSession) return;
 setFocusError('');
 const elapsed = Math.max(focusSession.focusedSeconds, focusSession.plannedSeconds - timerSeconds);
 try {
 const result = await api.patch<{ focusSession: FocusSessionRecord }>(`/api/focus-sessions/${focusSession.id}`, { status: 'paused', focusedSeconds: elapsed });
 setFocusSession(result.focusSession);
 setTimerRunning(false);
 } catch (cause) {
 setFocusError(explainAccessError(cause));
 throw cause;
 }
 }, [focusSession, timerRunning, timerSeconds]);
 const breakSessionKey = focusSession ? (focusSession.studySessionId ?? 'general') : selectedStudySessionId ?? focusTaskRecord?.id ?? 'general';
 const breakSessionRecord = focusSession?.studySessionId
  ? appData?.sessions.find((session) => session.id === focusSession.studySessionId)
  : focusSession ? undefined : selectedStudySession ?? focusTaskRecord;
 const breakDurationMinutes = breakSessionRecord
  ? breakSessionRecord.estimatedMinutes
  : focusSession ? focusSession.plannedSeconds / 60 : defaultFocusDurationSeconds / 60;
 const manualBreakLimit = breakCapacityForStudyDuration(breakDurationMinutes);
 const manualBreakCount = manualBreakCounts[breakSessionKey] ?? 0;
 const requestManualBreak = useCallback(() => {
  if ((manualBreakCounts[breakSessionKey] ?? 0) >= manualBreakLimit) return;
  setBreakError('');
  setStudyBreak({ source: 'manual', stage: 'prompt', sessionKey: breakSessionKey, resumeAfter: timerRunning, manualLimit: manualBreakLimit });
 }, [breakSessionKey, manualBreakCounts, manualBreakLimit, timerRunning]);
 const startManualBreak = useCallback(async (minutes: number) => {
  if (!studyBreak || studyBreak.source !== 'manual' || (manualBreakCounts[studyBreak.sessionKey] ?? 0) >= (studyBreak.manualLimit ?? manualBreakLimit)) return;
  setBreakError('');
  try {
   if (studyBreak.resumeAfter) await pauseFocusTimerForBreak();
   const next = { ...manualBreakCounts, [studyBreak.sessionKey]: (manualBreakCounts[studyBreak.sessionKey] ?? 0) + 1 };
   setManualBreakCounts(next);
   try { accountStorage.setItem(MANUAL_BREAK_COUNTS_KEY, JSON.stringify(next)); } catch { /* Keep the per-session limit in memory if storage is unavailable. */ }
   setStudyBreak({ ...studyBreak, stage: 'resting', endsAt: Date.now() + minutes * 60_000 });
  } catch (cause) { setBreakError(explainAccessError(cause)); throw cause; }
 }, [accountStorage, manualBreakCounts, manualBreakLimit, pauseFocusTimerForBreak, studyBreak]);
 const startAutomaticBreak = useCallback(() => {
  if (!studyBreak || studyBreak.source !== 'automatic') return;
  setStudyBreak({ ...studyBreak, stage: 'resting', endsAt: Date.now() + 5 * 60_000 });
 }, [studyBreak]);
 const continueAfterBreak = useCallback(async () => {
  const shouldResume = studyBreak?.resumeAfter;
  setBreakError('');
  setStudyBreak(null);
  if (shouldResume) await toggleTimer();
 }, [studyBreak, toggleTimer]);
 const keepRestingOrCloseBreak = useCallback(() => {
  if (studyBreak?.stage === 'confirm') setStudyBreak({ ...studyBreak, stage: 'resting' });
  else setStudyBreak(null);
 }, [studyBreak]);
 const endBreakWithConfirmation = useCallback(() => {
  if (studyBreak?.stage === 'resting') setStudyBreak({ ...studyBreak, stage: 'confirm' });
 }, [studyBreak]);
 const autoProgressRef = useRef<Record<string, number>>(readStoredNumberMap(AUTO_BREAK_PROGRESS_KEY, accountStorage));
 const activeStudyKey = focusSession ? (focusSession.studySessionId ?? 'general') : selectedStudySessionId ?? focusTaskRecord?.id ?? 'general';
 const pauseForBreakRef = useRef(pauseFocusTimerForBreak);
 pauseForBreakRef.current = pauseFocusTimerForBreak;
 useEffect(() => {
  autoProgressRef.current = readStoredNumberMap(AUTO_BREAK_PROGRESS_KEY, accountStorage);
 }, [accountStorage, activeStudyKey]);
 useEffect(() => {
  if (!timerRunning || focusSession?.status !== 'running' || studyBreak || automaticReminderPending.current) return;
  const interval = window.setInterval(() => {
   const progress = { ...autoProgressRef.current };
   const elapsed = (progress[activeStudyKey] ?? 0) + 1;
   if (elapsed < 35 * 60) {
    progress[activeStudyKey] = elapsed;
    autoProgressRef.current = progress;
    try { accountStorage.setItem(AUTO_BREAK_PROGRESS_KEY, JSON.stringify(progress)); } catch { /* Keep the in-memory cadence if storage is unavailable. */ }
    return;
   }
   progress[activeStudyKey] = 0;
   autoProgressRef.current = progress;
   try { accountStorage.setItem(AUTO_BREAK_PROGRESS_KEY, JSON.stringify(progress)); } catch { /* The timer still gets its reminder in this tab. */ }
   automaticReminderPending.current = true;
   void pauseForBreakRef.current().then(() => {
    setBreakError('');
    setStudyBreak({ source: 'automatic', stage: 'prompt', sessionKey: activeStudyKey, resumeAfter: true });
   }).catch(() => undefined).finally(() => { automaticReminderPending.current = false; });
  }, 1000);
  return () => window.clearInterval(interval);
 }, [accountStorage, activeStudyKey, focusSession?.status, studyBreak, timerRunning]);
 const dismissFocusPrompt = useCallback(() => {
  if (focusPrompt) markFocusPromptHandled(focusPrompt.sessionId, accountStorage);
 setFocusPrompt(null);
 }, [accountStorage, focusPrompt]);
 const startFocusFromPrompt = useCallback(async (minutes: number) => {
 if (!focusPrompt) return false;
 const session = appData?.sessions.find((entry) => entry.id === focusPrompt.sessionId);
 const started = await startFocusTimer(minutes * 60, focusPrompt.sessionId, session?.planStepId ?? null);
 if (started) dismissFocusPrompt();
 return started;
 }, [focusPrompt, appData, startFocusTimer, dismissFocusPrompt]);
 const keepStudying = useCallback(() => {
 setFocusCompletionOpen(false);
 setFocusCompletionError('');
 setFocusCompletedSessionId(null);
 setFocusSession(null);
 focusCompletionRequested.current = false;
 setTimerSeconds(defaultFocusDurationSeconds);
 }, [defaultFocusDurationSeconds]);
 const finishStudySession = useCallback(async () => {
 setFocusCompletionSaving(true);
 setFocusCompletionError('');
 try {
 if (focusCompletedSessionId) {
 const session = appData?.sessions.find((entry) => entry.id === focusCompletedSessionId);
 if (session?.status === 'in_progress') {
 await api.post(`/api/study-sessions/${focusCompletedSessionId}/complete`, { actualMinutes: focusCompletedMinutes });
 }
 }
 await refreshBootstrap();
 setFocusCompletionOpen(false);
 setFocusSession(null);
 setFocusCompletedSessionId(null);
 focusCompletionRequested.current = false;
 setTimerSeconds(defaultFocusDurationSeconds);
 } catch (cause) {
 setFocusCompletionError(explainAccessError(cause));
 } finally {
 setFocusCompletionSaving(false);
 }
 }, [focusCompletedSessionId, focusCompletedMinutes, appData, refreshBootstrap, defaultFocusDurationSeconds]);
 const [soundActive,setSoundActive]=useState(0); const [soundPlaying,setSoundPlaying]=useState(false); const [soundVolume,setSoundVolume]=useState(34);
 const soundVolumeRef=useRef(soundVolume); soundVolumeRef.current=soundVolume;
 const soundPlayerRef=useRef<FocusSoundPlayer|null>(null); if(!soundPlayerRef.current)soundPlayerRef.current=new FocusSoundPlayer();
 useEffect(()=>()=>soundPlayerRef.current?.dispose(),[]);
 useEffect(()=>{if(!appData)return;const index=focusSoundOptions.findIndex(sound=>sound.name===appData.sound.soundName);if(index>=0)setSoundActive(index);setSoundVolume(appData.sound.volume);soundVolumeRef.current=appData.sound.volume},[appData]);
 const playSound=useCallback((index:number)=>{soundPlayerRef.current?.play(focusSoundOptions[index],soundVolumeRef.current);setSoundActive(index);setSoundPlaying(true)},[]);
 const stopSound=useCallback(()=>{soundPlayerRef.current?.stop();setSoundPlaying(false)},[]);
 const selectSound=useCallback((index:number)=>{setSoundActive(index);if(soundPlaying)soundPlayerRef.current?.play(focusSoundOptions[index],soundVolumeRef.current);void api.put('/api/preferences/sound',{name:focusSoundOptions[index].name,volume:soundVolumeRef.current}).catch(()=>undefined)},[soundPlaying]);
 const changeSoundVolume=useCallback((volume:number)=>{soundVolumeRef.current=volume;soundPlayerRef.current?.setVolume(volume);setSoundVolume(volume);void api.put('/api/preferences/sound',{name:focusSoundOptions[soundActive].name,volume}).catch(()=>undefined)},[soundActive]);
 const soundProps=useMemo(()=>({active:soundActive,playing:soundPlaying,volume:soundVolume,onPlay:playSound,onStop:stopSound,onSelectSound:selectSound,onVolumeChange:changeSoundVolume}),[soundActive,soundPlaying,soundVolume,playSound,stopSound,selectSound,changeSoundVolume]);
 useLayoutEffect(()=>{
 resetRouteScroll({
 viewport:window,
 documentRoot:document.documentElement,
 documentBody:document.body,
 routeView:document.querySelector<HTMLElement>('.route-view'),
 });
 },[route]);
  const go=useCallback((nextRoute:Route)=>{
    if (nextRoute === route) return;
    const nextIndex = routeHistoryIndex.current + 1;
    routeHistoryIndex.current = nextIndex;
    const url = new URL(window.location.href);
    url.searchParams.set('route', nextRoute);
    window.history.pushState({ studyNousRoute: nextRoute, studyNousIndex: nextIndex } satisfies AppRouteHistoryState, '', url);
    setFocusPrompt((candidate) => candidate && candidate.destination !== nextRoute ? null : candidate);
    setRoute(nextRoute);
  },[route]);
  const goBack=useCallback(()=>{
    if (canGoBackInBrowser(routeHistoryIndex.current, window.history.length)) {
      window.history.back();
    }
  },[]);
 const handlePlanCreated = useCallback((created: { goal: Pick<StudyGoalRecord, 'id' | 'title' | 'subject' | 'objective' | 'deadline' | 'minutesPerDay' | 'status'>; topics: TopicRecord[]; sessions: StudySessionRecord[] }) => {
 const goal: StudyGoalRecord = { ...created.goal, createdAt: new Date().toISOString() };
 setPlanGoalId(goal.id);
 setAppData((current) => current ? {
 ...current,
 goals: [...current.goals.filter((item) => item.id !== goal.id), goal],
 topics: [...current.topics.filter((item) => !created.topics.some((topic) => topic.id === item.id)), ...created.topics],
 sessions: [...current.sessions.filter((item) => !created.sessions.some((session) => session.id === item.id)), ...created.sessions],
 } : current);
 setTasks((current) => [...current.filter((task) => !created.sessions.some((session) => session.id === task.id)), ...sessionsToTasks(created.sessions, created.topics)]);
 go('plan');
 }, [go]);
 const openStudySession = useCallback((id: string) => {
 setFocusPrompt((candidate) => candidate && candidate.sessionId !== id ? null : candidate);
 setSelectedStudySessionId(id);
 }, []);
 const clearSelectedStudySession = useCallback(() => setSelectedStudySessionId(null), []);
 const deleteStudySession = useCallback(async (id: string) => {
 await api.delete(`/api/study-sessions/${id}`);
 setAppData((current) => current ? { ...current, sessions: current.sessions.filter((session) => session.id !== id) } : current);
 setTasks((current) => current.filter((task) => task.id !== id));
 setSelectedStudySessionId((current) => current === id ? null : current);
 }, []);
 const startPlannedSession = useCallback(async (id: string, sessionOverride?: StudySessionRecord) => {
 const session = appData?.sessions.find((entry) => entry.id === id) ?? sessionOverride;
 let stepDetails = { planStepId: session?.planStepId ?? null, planStepTitle: session?.planStepTitle ?? null, planStepEstimatedMinutes: session?.planStepEstimatedMinutes ?? null };
 if (session?.status === 'planned') {
 const result = await api.post<{ session: Pick<StudySessionRecord, 'planStepId' | 'planStepTitle' | 'planStepEstimatedMinutes'> }>(`/api/study-sessions/${id}/start`, {});
 stepDetails = { ...stepDetails, ...result.session };
 }
 const startedSession = session ? { ...session, ...stepDetails, status: session.status === 'planned' ? 'in_progress' as const : session.status } : null;
 setAppData((current) => current && startedSession ? {
 ...current,
 sessions: current.sessions.some((entry) => entry.id === id)
 ? current.sessions.map((entry) => entry.id === id ? startedSession : entry.status === 'in_progress' ? { ...entry, status: 'planned' as const } : entry)
 : [...current.sessions.map((entry) => entry.status === 'in_progress' ? { ...entry, status: 'planned' as const } : entry), startedSession],
 } : current);
 setTasks((current) => startedSession ? current.some((task) => task.id === id)
 ? current.map((task) => task.id === id ? { ...task, status: 'in_progress' as const, done: false } : task.status === 'in_progress' ? { ...task, status: 'planned' as const, done: false } : task)
 : [...current.map((task) => task.status === 'in_progress' ? { ...task, status: 'planned' as const, done: false } : task), ...sessionsToTasks([startedSession], appData?.topics)]
 : current);
 setSelectedStudySessionId(id);
 const destination = session ? studySessionDestination(session) : 'session';
 setAutoStartPlanTool(destination === 'quiz' || destination === 'cards'
 ? session?.isManualCalendarEvent && !session.materialId ? null : { sessionId: id, tool: destination }
 : null);
 if (session && (session.status === 'planned' || session.status === 'in_progress') && !readHandledFocusPromptIds(accountStorage)[id]) {
 setFocusError('');
 setFocusPrompt({ sessionId: id, destination, defaultMinutes: Math.max(1, Math.min(480, Number(stepDetails.planStepEstimatedMinutes ?? session.estimatedMinutes) || 25)), stage: 'pending' });
 } else {
 setFocusPrompt((candidate) => candidate?.sessionId === id ? null : candidate);
 }
 go(destination);
 void refreshBootstrap().catch(() => undefined);
 }, [appData, refreshBootstrap, go]);
 const startCalendarSession = useCallback((session: StudySessionRecord) => startPlannedSession(session.id, session), [startPlannedSession]);
 const screen = useMemo(() => {
 switch (route) {
 case 'home': return <HomeScreen go={go} bootstrap={appData!} tasks={tasks} displayName={profileIdentity.displayName}/>;
      case 'study-choice': return <StudyChoiceScreen sessions={appData!.sessions} go={go} goBack={goBack} onStartNewSession={() => { window.sessionStorage.removeItem(studyThreadStorageKey('socratic', null)); window.sessionStorage.removeItem(studyThreadStorageKey('productive', null)); window.sessionStorage.setItem(pendingStudyChatModeStorageKey, 'socratic'); clearSelectedStudySession(); go('setup'); }}/>;
      case 'setup': return <SetupScreen go={go} goBack={goBack} onCreated={refreshBootstrap} onPlanCreated={handlePlanCreated}/>;
 case 'plan': return <PlanBoardScreen go={go} goBack={goBack} tasks={tasks.filter((task) => task.goalId === (planGoalId ?? latestActiveGoalId(appData!.goals) ?? appData!.goals.at(-1)?.id)).slice(0, 8)} onStart={startPlannedSession}/>;
      case 'session': return <StudyCentralScreen go={go} goBack={goBack} bootstrap={appData!} tasks={tasks} setTasks={setTasks} refresh={refreshBootstrap} focusError={focusError} soundName={focusSoundOptions[soundActive].name} focusTimerLabel={focusTimerLabel} timerCanFinish={!!focusSession && (focusSession.status === 'running' || focusSession.status === 'paused')} timerSeconds={timerSeconds} timerDurationSeconds={timerDurationSeconds} timerRunning={timerRunning} onToggleTimer={toggleTimer} onResetTimer={() => void finishFocusTimer()} selectedStudySessionId={selectedStudySessionId} onOpenStudySession={openStudySession} onStartSession={startPlannedSession} onClearSelectedStudySession={clearSelectedStudySession} onDeleteStudySession={deleteStudySession} onRequestBreak={requestManualBreak} onDismissFocusError={clearFocusError} manualBreakCount={manualBreakCount} manualBreakLimit={manualBreakLimit} displayName={profileIdentity.displayName} profileAvatarSrc={avatarSourceFor(profileIdentity.avatarId)}/>;
 case 'quiz': return <QuizWorkspaceScreen go={go} bootstrap={appData!} refresh={refreshBootstrap} soundName={focusSoundOptions[soundActive].name} focusTimerLabel={focusTimerLabel} timerCanFinish={!!focusSession && (focusSession.status === 'running' || focusSession.status === 'paused')} timerSeconds={timerSeconds} timerDurationSeconds={timerDurationSeconds} timerRunning={timerRunning} onToggleTimer={toggleTimer} onResetTimer={() => void finishFocusTimer()} selectedStudySessionId={selectedStudySessionId} onOpenStudySession={openStudySession} onClearSelectedStudySession={clearSelectedStudySession} onDeleteStudySession={deleteStudySession} onRequestBreak={requestManualBreak} manualBreakCount={manualBreakCount} manualBreakLimit={manualBreakLimit} autoStartSessionId={autoStartPlanTool?.tool === 'quiz' ? autoStartPlanTool.sessionId : null} onAutoStartConsumed={consumeAutoStartPlanTool}/>;
 case 'cards': return <CardsWorkspaceScreen go={go} bootstrap={appData!} refresh={refreshBootstrap} soundName={focusSoundOptions[soundActive].name} focusTimerLabel={focusTimerLabel} timerCanFinish={!!focusSession && (focusSession.status === 'running' || focusSession.status === 'paused')} timerSeconds={timerSeconds} timerDurationSeconds={timerDurationSeconds} timerRunning={timerRunning} onToggleTimer={toggleTimer} onResetTimer={() => void finishFocusTimer()} selectedStudySessionId={selectedStudySessionId} onOpenStudySession={openStudySession} onClearSelectedStudySession={clearSelectedStudySession} onDeleteStudySession={deleteStudySession} onRequestBreak={requestManualBreak} manualBreakCount={manualBreakCount} manualBreakLimit={manualBreakLimit} autoStartSessionId={autoStartPlanTool?.tool === 'cards' ? autoStartPlanTool.sessionId : null} onAutoStartConsumed={consumeAutoStartPlanTool} accountStorage={accountStorage}/>;
 case 'calendar': return <CalendarScreen bootstrap={appData!} go={go} onCreated={refreshBootstrap} onStartSession={startCalendarSession}/>;
 case 'library': return <LibraryScreen go={go} bootstrap={appData!} refresh={refreshBootstrap} accountStorage={accountStorage}/>;
 case 'progress': return <ProgressScreen go={go} refresh={refreshBootstrap} identity={profileIdentity} onEditIdentity={openProfileIdentity}/>;
 case 'sounds': return <SoundScreen go={go} {...soundProps}/>;
 }
 }, [route, tasks, appData, go, goBack, refreshBootstrap, focusError, soundProps, soundActive, timerSeconds, timerDurationSeconds, timerRunning, toggleTimer, finishFocusTimer, focusSession, focusTimerLabel, pauseFocusTimerForBreak, requestManualBreak, manualBreakCount, manualBreakLimit, clearFocusError, deleteStudySession, selectedStudySessionId, openStudySession, clearSelectedStudySession, planGoalId, handlePlanCreated, startPlannedSession, startCalendarSession, autoStartPlanTool, consumeAutoStartPlanTool, profileIdentity, openProfileIdentity]);
 if (startupStatus !== 'ready' || !appData) return <div className="app route-startup"><div className="ambient ambient-a"/><div className="ambient ambient-b"/><header className="topbar"><Logo/></header><main className="startup-screen" role="status"><h1>{startupStatus === 'error' ? 'StudyNous is temporarily unavailable.' : 'Opening your study space...'}</h1>{startupStatus === 'error' && <><p>{startupError}</p><button className="primary action-primary" type="button" onClick={retryStartup}>Try again <ArrowRight/></button></>}</main></div>;
 const focusPromptSession = appData.sessions.find((session) => session.id === focusPrompt?.sessionId);
 const focusPromptGoal = appData.goals.find((goal) => goal.id === focusPromptSession?.goalId);
 const focusPromptTitle = focusPromptSession?.planStepTitle ?? focusPromptSession?.title ?? 'Study session';
 const focusPromptMinutes = focusPromptSession?.planStepEstimatedMinutes ?? focusPrompt?.defaultMinutes ?? 25;
 const immersiveStudyTool = route === 'session' || route === 'cards' || route === 'quiz' || route === 'study-choice';
 return <div className={`app route-${route}`}><div className="ambient ambient-a"/><div className="ambient ambient-b"/>{!immersiveStudyTool && <Topbar identity={profileIdentity} onOpenIdentity={openProfileIdentity}/>}<AnimatePresence mode="wait">{<div className="route-view" key={route}>{screen}</div>}</AnimatePresence>{route !== 'study-choice' && <Dock route={route} go={go} avatarSrc={avatarSourceFor(profileIdentity.avatarId)}/>}<AnimatePresence>{profileIdentityOpen && <ProfileIdentityPanel identity={profileIdentity} accountEmail={accountEmail} onAvatarChange={updateProfileAvatar} onNameSave={saveProfileName} onSignOut={onSignOut} onAccountDeleted={onAccountDeleted} onClose={closeProfileIdentity}/>}</AnimatePresence><AnimatePresence>{focusPrompt?.stage === 'open' && focusPromptSession && <ReadyToFocusModal title={focusPromptTitle} subject={focusPromptGoal?.subject || 'Study session'} defaultMinutes={focusPromptMinutes} error={focusError} onStart={startFocusFromPrompt} onNotNow={dismissFocusPrompt}/>}{focusCompletionOpen && <FocusCompletionModal minutes={focusCompletedMinutes} error={focusCompletionError} saving={focusCompletionSaving} onFinishSession={() => void finishStudySession()} onKeepStudying={keepStudying}/>}{studyBreak && <StudyBreakExperience value={studyBreak} manualCount={manualBreakCounts[studyBreak.sessionKey] ?? 0} manualLimit={studyBreak.manualLimit ?? manualBreakLimit} error={breakError} onStartManual={startManualBreak} onStartAutomatic={startAutomaticBreak} onContinueAutomatic={() => void continueAfterBreak()} onRequestEnd={endBreakWithConfirmation} onConfirmReturn={() => continueAfterBreak()} onKeepResting={keepRestingOrCloseBreak}/>}</AnimatePresence></div>;
}
