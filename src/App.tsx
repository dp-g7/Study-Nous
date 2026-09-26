import { type CSSProperties, type FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, Brain, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, CirclePause, Clock3, Cloud, FileText, Flame,
  Headphones, Home, Library, ListChecks, LockKeyhole, MessageCircle, MoreHorizontal, Music2,
  Pause, Pencil, Play, Plus, RotateCcw, Search, Send, Settings2, Sparkles, Target,
  TimerReset, Upload, Volume2, WandSparkles, X, Zap
} from 'lucide-react';
import { addCalendarMonths, buildMonthGrid, formatCalendarDate, formatCalendarMonth } from './calendar';
import { FocusSoundPlayer, focusSoundOptions } from './focus-sound';
import { resetRouteScroll } from './route-scroll';
import { api, ApiClientError, type AppBootstrap } from './api';
import { sessionsToTasks, type StudyTask } from './study-data';
import {
  consumeSelectedFlashcardDeck,
  consumeSelectedFlashcardDeckId,
  getFlashcardAction,
  getSavedFlashcardDecks,
  saveFlashcardDeck,
  selectSavedFlashcardDeck,
  type SavedFlashcardDeck,
} from './flashcards';

type Route = 'home' | 'setup' | 'plan' | 'session' | 'quiz' | 'cards' | 'calendar' | 'library' | 'progress' | 'sounds';
type Material = { name: string; type: string; size: string };
type Task = StudyTask;

const quizQuestions = [
  { q: 'Which organelle is mainly responsible for producing ATP?', options: ['Nucleus', 'Mitochondrion', 'Ribosome', 'Golgi apparatus'], answer: 1, hint: 'Think of the cell’s energy conversion system.' },
  { q: 'Why is the cell membrane described as selectively permeable?', options: ['It blocks everything', 'It controls what enters and leaves', 'It creates proteins', 'It stores DNA'], answer: 1, hint: 'Focus on regulation rather than complete separation.' },
  { q: 'What is the strongest link between ribosomes and the rough ER?', options: ['Both store water', 'Both produce ATP', 'They cooperate in protein production', 'They digest waste'], answer: 2, hint: 'One builds; the other helps process and transport.' },
];

const cards: [string,string][] = [
  ['Mitochondrion', "The mitochondrion is the site of cellular respiration and produces ATP, the cell's main energy currency."],
  ['Selective permeability', 'The membrane allows some substances through while restricting others.'],
  ['Ribosome → Rough ER', 'Ribosomes assemble proteins; the rough ER folds and transports many of them.'],
  ['Nucleus', 'The nucleus stores DNA and helps direct the cell’s growth, function, and reproduction.'],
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

function Dock({ route, go }: { route: Route; go: (r: Route) => void }) {
  const items: [Route, string, React.ReactNode][] = [
    ['home', 'Home', <Home size={19}/>], ['calendar', 'Calendar', <CalendarDays size={19}/>],
    ['session', 'Study Central', <MessageCircle size={20}/>], ['sounds', 'Focus Sounds', <Headphones size={19}/>],
    ['library', 'Library', <Library size={19}/>], ['progress', 'Profile', <Zap size={19}/>],
  ];
  return <nav className="dock" aria-label="Main navigation">{items.map(([r, label, icon], i) =>
    <button key={r} aria-label={label} aria-current={route === r ? 'page' : undefined} onClick={() => go(r)} className={`${route === r ? 'active' : ''} ${i === 2 ? 'dock-primary' : ''}`}>
      {route === r && <motion.span layoutId="dock-active" className="dock-active" transition={{ type: 'spring', stiffness: 390, damping: 32 }} />}
      <span className="dock-icon">{icon}</span><span className="dock-label">{label}</span>
    </button>)}</nav>;
}

function Topbar({ go }: { go: (r: Route) => void }) {
  return <header className="topbar"><Logo/><div className="top-actions"><IconButton label="Search"><Search size={19}/></IconButton><IconButton label="Settings"><Settings2 size={19}/></IconButton><button className="avatar" onClick={() => go('progress')} aria-label="Open profile">D</button></div></header>;
}

function LegacyHomeScreen({ go }: { go: (r: Route) => void }) {
  const userName = localStorage.getItem('studynous:userName')
    || localStorage.getItem('userName')
    || 'Dionysis';

  return <Page>
    <section className="home-intro">
      <div className="home-greeting">
        <span className="home-date paper-tab"><b>Thursday, 17 September</b></span>
        <h1>Hey,<br/><em>{userName}.</em></h1>
        <p>Let’s make today count.</p>
      </div>
      <img className="home-mountain" src="/collage-web/mountain-progress.webp" alt="" aria-hidden="true"/>
    </section>
    <section className="home-grid">
      <motion.button className="hero-card span-7" whileHover={{ y: -4 }} onClick={() => go('setup')}>
        <div className="hero-copy"><span className="eyebrow"><Sparkles size={15}/> Your next step</span><h2>Biology review</h2><p className="session-meta"><Clock3/> 18:30 <i/> ~ 50 min</p><span className="cta">Start session <ArrowRight size={18}/></span></div>
        <div className="hero-visual"><img className="collage-piece collage-home-ideas" src="/collage-web/good-ideas.webp" alt="" aria-hidden="true"/></div>
      </motion.button>
      <div className="glass-card span-5 focus-card"><div className="focus-content"><div className="card-head"><div><span className="eyebrow">Today</span><h3>Focus rhythm</h3></div><Pill tone="success"><Flame size={14}/> 6 day streak</Pill></div><div className="focus-main"><div><div className="rhythm-bars">{[42,68,55,81,76,92,64].map((h,i)=><div key={i} className={i===5?'today':''}><motion.span initial={{height:0}} animate={{height:`${h}%`}} transition={{delay:.1+i*.05,duration:.7,ease:[.16,1,.3,1]}}/><small>{['F','S','S','M','T','W','T'][i]}</small></div>)}</div><div className="focus-total"><strong>3h 42m</strong><span>focused this week</span></div></div><p className="focus-note">Disciplined<br/>today, freer<br/>tomorrow.</p></div></div></div>
      <div className="up-next-head span-12"><span className="paper-tab"><b>Up next</b></span><TertiaryButton onClick={() => go('calendar')}>View all <ArrowRight/></TertiaryButton></div>
      <div className="quick-actions span-12">
        <button className="tool-card" onClick={() => go('calendar')}><CalendarDays/><span><small>Up next</small><strong>Biology review</strong><em>Today · 18:30</em></span><ChevronRight/></button>
        <button className="tool-card" onClick={() => go('cards')}><RotateCcw/><span><small>Keep fresh</small><strong>12 flashcards</strong><em>4 need attention</em></span><ChevronRight/></button>
        <button className="tool-card optional-tool" onClick={() => go('quiz')}><Target/><span><small>Quick check</small><strong>5-minute quiz</strong><em>Cell systems</em></span><ChevronRight/></button>
      </div>
    </section>
  </Page>;
}

function HomeScreen({ go, bootstrap, tasks }: { go: (r: Route) => void; bootstrap: AppBootstrap; tasks: Task[] }) {
  const userName = localStorage.getItem('studynous:userName') || localStorage.getItem('userName') || 'there';
  const now = new Date();
  const nextTask = tasks.find((task) => task.status === 'in_progress') ?? tasks.find((task) => task.status === 'planned');
  const nextGoal = bootstrap.goals.find((goal) => goal.id === bootstrap.sessions.find((session) => session.id === nextTask?.id)?.goalId) ?? bootstrap.goals[0];
  const dueCards = bootstrap.decks.reduce((total, deck) => total + deck.dueCount, 0);
  const thisWeek = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
    const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
    const count = bootstrap.sessions.filter((session) => session.status === 'completed' && (() => { const date = new Date(session.completedAt || session.scheduledAt); return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` === key; })()).length;
    return { day, count };
  });
  const maximum = Math.max(1, ...thisWeek.map((item) => item.count));
  const scheduledAt = nextTask ? bootstrap.sessions.find((session) => session.id === nextTask.id)?.scheduledAt : undefined;
  return <Page><section className="home-intro"><div className="home-greeting"><span className="home-date paper-tab"><b>{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</b></span><h1>Hey,<br/><em>{userName}.</em></h1><p>{nextTask ? 'Your next planned step is ready.' : 'Set a goal and make today count.'}</p></div><img className="home-mountain" src="/collage-web/mountain-progress.webp" alt="" aria-hidden="true"/></section>
    <section className="home-grid"><motion.button className="hero-card span-7" whileHover={{ y: -4 }} onClick={() => go(nextTask ? 'session' : 'setup')}><div className="hero-copy"><span className="eyebrow"><Sparkles size={15}/> Your next step</span><h2>{nextTask?.title ?? (nextGoal?.title || 'Create your first study goal')}</h2><p className="session-meta"><Clock3/> {scheduledAt ? new Date(scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Choose a deadline'} <i/> {nextTask ? `${nextTask.minutes} min` : 'Plan a session'}</p><span className="cta">{nextTask ? 'Start studying' : 'Create a plan'} <ArrowRight size={18}/></span></div><div className="hero-visual"><img className="collage-piece collage-home-ideas" src="/collage-web/good-ideas.webp" alt="" aria-hidden="true"/></div></motion.button>
      <div className="glass-card span-5 focus-card"><div className="focus-content"><div className="card-head"><div><span className="eyebrow">This week</span><h3>Study rhythm</h3></div><Pill tone="success"><Flame size={14}/> {bootstrap.sessions.filter((session) => session.status === 'completed').length} completed</Pill></div><div className="focus-main"><div><div className="rhythm-bars">{thisWeek.map(({ day, count }) => <div key={day.toISOString()} className={day.toDateString() === now.toDateString() ? 'today' : ''} title={`${count} sessions completed`}><motion.span initial={{ height: 0 }} animate={{ height: `${Math.max(8, count / maximum * 100)}%` }} transition={{ duration: .5 }}/><small>{day.toLocaleDateString(undefined, { weekday: 'narrow' })}</small></div>)}</div><div className="focus-total"><strong>{bootstrap.materials.length}</strong><span>materials connected</span></div></div><p className="focus-note">Small steps,<br/>adapted to<br/>your progress.</p></div></div></div>
      <div className="up-next-head span-12"><span className="paper-tab"><b>Study plan</b></span><TertiaryButton onClick={() => go('calendar')}>View calendar <ArrowRight/></TertiaryButton></div>
      <div className="quick-actions span-12"><button className="tool-card" onClick={() => go('calendar')}><CalendarDays/><span><small>Next planned</small><strong>{nextTask?.title ?? 'No session planned'}</strong><em>{scheduledAt ? new Date(scheduledAt).toLocaleDateString() : 'Add a goal and deadline'}</em></span><ChevronRight/></button><button className="tool-card" onClick={() => go('cards')}><RotateCcw/><span><small>Active recall</small><strong>{bootstrap.decks.length ? `${bootstrap.decks.length} flashcard sets` : 'Create flashcards'}</strong><em>{dueCards ? `${dueCards} cards due` : 'Review from your materials'}</em></span><ChevronRight/></button><button className="tool-card optional-tool" onClick={() => go('quiz')}><Target/><span><small>Check understanding</small><strong>{bootstrap.topics.length ? `${bootstrap.topics.length} topics available` : 'Create a quiz'}</strong><em>Questions from your learning context</em></span><ChevronRight/></button></div>
    </section></Page>;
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

function SetupScreen({ go, onCreated }: { go: (r: Route) => void; onCreated: () => Promise<AppBootstrap> }) {
  const [step, setStep] = useState(0); const [files, setFiles] = useState<File[]>([]); const [minutes, setMinutes] = useState(50); const [goal, setGoal] = useState('Understand the topic'); const [title, setTitle] = useState('Study goal'); const [subject, setSubject] = useState(''); const [deadline, setDeadline] = useState(() => dateInputValue(14)); const [dragging, setDragging] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const uploadedMaterials = useRef(new Map<File, string>());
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
      await api.post('/api/goals', { title: title.trim(), subject: subject.trim(), objective: goal, deadline, minutesPerDay: minutes, materialIds });
      await onCreated();
      go('plan');
    } catch (cause) {
      setError(explainAccessError(cause));
    } finally {
      setSaving(false);
    }
  };
  const timeCopy = formatAvailableTime(minutes);
  const setupAction = step === 0
    ? <PrimaryButton onClick={() => setStep(1)}>Continue <ArrowRight/></PrimaryButton>
    : step === 1
      ? <PrimaryButton onClick={() => setStep(2)}>Shape my session <ArrowRight/></PrimaryButton>
      : <><PrimaryButton disabled={saving} onClick={() => void createPlan()}>{saving ? 'Building your plan…' : 'Generate my plan'} <WandSparkles/></PrimaryButton><small className="ready-privacy"><LockKeyhole/> Materials stay private in your StudyNous library.</small>{error && <p className="setup-error" role="alert">{error}</p>}</>;
  return <Page className={step===1 ? 'time-page' : step===2 ? 'ready-page' : ''}>{step===0&&<CollageLayer variant="upload" />}<div className="subnav"><button className="back" onClick={() => step ? setStep(step-1) : go('home')}><ArrowLeft/>Back</button><div className="stepper">{[0,1,2].map(i=><span key={i} className={i<=step?'active':''}/>)}</div><span className="step-label">{step+1} of 3</span></div>
    <div className="setup-shell"><AnimatePresence mode="wait">
      {step===0 && <motion.section key="materials" {...slideIn} className="setup-panel"><Pill tone="soft"><Upload size={14}/> Study material</Pill><h1>What are we<br/><em>working with?</em></h1><p>Add notes, exercises, screenshots or theory. Materials are optional—you can begin with a goal and subject.</p><label className={`upload-zone ${dragging ? 'is-dragging' : ''}`} onDragEnter={()=>setDragging(true)} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={handleDrop}><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md" onChange={e=>acceptFiles(e.target.files)}/><span className="upload-orb"><Upload/></span><strong>{dragging ? 'Release to add material' : 'Drop your material here'}</strong><span>or choose PDF, DOCX, text, or image files</span></label>
      <div className="file-list">{files.map((f,i)=><motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} key={`${f.name}-${f.size}-${i}`}><span className="file-icon"><FileText/></span><span><strong>{f.name}</strong><small>{f.name.split('.').pop()?.toUpperCase()} · {Math.max(.1,f.size/1024/1024).toFixed(1)} MB</small></span><IconButton label={`Remove ${f.name}`} onClick={()=>setFiles(current=>current.filter((_,x)=>x!==i))}><X size={17}/></IconButton></motion.div>)}</div>
      </motion.section>}
      {step===1 && <motion.section key="time" {...slideIn} className="setup-panel time-panel">
        <img className="time-collage time-collage-notes" src="/collage-web/study-notes-time.png" alt="" aria-hidden="true"/>
        <img className="time-collage time-collage-stopwatch" src="/collage-web/focus-stopwatch.png" alt="" aria-hidden="true"/>
        <Pill tone="soft"><Clock3 size={14}/> Available time</Pill>
        <h1>How much time<br/><em>do you have?</em></h1>
        <p>We’ll fit the plan to your time—without cramming or padding it.</p>
        <div className={`time-display ${timeCopy.mode}`} aria-label={`${timeCopy.value}${timeCopy.unit ? ` ${timeCopy.unit}` : ''}`}><motion.strong key={minutes} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>{timeCopy.value}</motion.strong></div>
        <div className="study-goal-fields"><label>Goal title<input value={title} maxLength={180} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Physics exam"/></label><label>Subject<input value={subject} maxLength={120} onChange={e=>setSubject(e.target.value)} placeholder="e.g. Physics"/></label><label>Deadline<input type="date" min={dateInputValue(0)} value={deadline} onChange={e=>setDeadline(e.target.value)}/></label></div>
        <input className="range" style={{'--range-fill':`${((minutes-20)/220)*100}%`} as CSSProperties} type="range" min="20" max="240" step="5" value={minutes} onChange={e=>setMinutes(+e.target.value)}/>
        <div className="range-labels"><span>20m</span><span>4h</span></div>
        <div className="choice-grid time-choice-grid">{timeChoices.map(choice=><ChoiceCard selected={goal===choice.label} onClick={()=>setGoal(choice.label)} key={choice.label}><span className="choice-label">{choice.label}</span>{choice.icon}</ChoiceCard>)}</div>
      </motion.section>}
      {step===2 && <motion.section key="ready" {...slideIn} className="setup-panel ready-panel ready-reference">
        <div className="ready-copy"><h1>Your<br/>inputs are<br/><em>clear.</em></h1><span className="ready-title-mark" aria-hidden="true"/><p>StudyNous will plan {subject.trim()||'your subject'} toward {deadline}, shaping a {minutes}-minute daily path for {goal.toLowerCase()}.</p></div>
        <img className="ready-goal-art" src="/collage-web/goal-keep-showing-up.png" alt="Goal: Keep Showing Up. Progress over perfection."/>
        <section className="ready-study-card" aria-label="Study time summary"><img className="ready-study-paper" src="/collage-web/torn-study-paper.png" alt="" aria-hidden="true"/><h2>STUDY TIME</h2><span className="ready-study-mark" aria-hidden="true"/><div className="ready-study-grid"><div><FileText/><b>{files.length}</b><small>Materials</small></div><div><Clock3/><b>{minutes}m</b><small>Available</small></div><div className="goal-metric"><Target/><small>{goal}</small></div></div></section>
      </motion.section>}
    </AnimatePresence></div><SetupActionPortal className={step===2 ? 'ready-action-portal' : ''}>{setupAction}</SetupActionPortal></Page>;
}
const slideIn = { initial:{opacity:0,x:22,filter:'blur(6px)'}, animate:{opacity:1,x:0,filter:'blur(0px)'}, exit:{opacity:0,x:-18,filter:'blur(4px)'}, transition:{duration:.42,ease:[.16,1,.3,1] as const} };

function PlanScreen({ go, tasks }: { go:(r:Route)=>void; tasks:Task[] }) {
  return <Page><div className="subnav"><button className="back" onClick={()=>go('setup')}><ArrowLeft/>Adjust</button><Pill tone="success"><Check size={14}/> Plan ready</Pill><span/></div><div className="plan-layout"><section className="plan-intro"><Orb compact/><Pill tone="soft"><Sparkles size={14}/> Built from your material</Pill><h1>Here’s your clearest<br/><em>way through.</em></h1><p>The order alternates understanding and retrieval, then finishes with the weakest concepts.</p><div className="plan-metrics"><div><strong>50</strong><span>minutes</span></div><div><strong>4</strong><span>focus blocks</span></div><div><strong>1</strong><span>guided break</span></div></div><PrimaryButton onClick={()=>go('session')}><Play fill="currentColor"/> Start session</PrimaryButton></section><section className="timeline">{tasks.map((t,i)=><motion.div className="timeline-row" key={t.id} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.14+i*.08,ease:[.16,1,.3,1]}}><div className="timeline-line"><span style={{background:t.accent}}>{i+1}</span>{i<tasks.length-1&&<i/>}</div><div className="glass-card timeline-card"><div><small>{t.minutes} min · {i===2?'checkpoint':'focus block'}</small><h3>{t.title}</h3><p>{t.detail}</p></div>{i===2?<Target/>:<BookOpen/>}</div></motion.div>)}</section></div></Page>
}

function SessionScreen({ go, tasks, setTasks }: { go:(r:Route)=>void;tasks:Task[];setTasks:React.Dispatch<React.SetStateAction<Task[]>> }) {
  const [seconds,setSeconds]=useState(16*60); const [running,setRunning]=useState(false); const [tab,setTab]=useState<'plan'|'coach'>('plan'); const [breakOpen,setBreakOpen]=useState(false); const [message,setMessage]=useState(''); const [confidence,setConfidence]=useState(''); const [chat,setChat]=useState([{who:'ai',text:'I’m here when you get stuck. I’ll start with a hint so the thinking stays yours.'}]);
  useEffect(()=>{if(!running)return;const id=setInterval(()=>setSeconds(s=>Math.max(0,s-1)),1000);return()=>clearInterval(id)},[running]);
  const current=tasks.find(t=>!t.done)??tasks[tasks.length-1]; const mm=String(Math.floor(seconds/60)).padStart(2,'0'),ss=String(seconds%60).padStart(2,'0');
  const send=()=>{if(!message.trim())return;setChat(c=>[...c,{who:'me',text:message},{who:'ai',text:'Start by naming what the cell needs to achieve here. Which structure has a job that matches that need?'}]);setMessage('')};
  return <Page><div className="session-top"><button className="back" onClick={()=>go('home')}><X/>End</button><span className="session-status"><i/> Session in progress</span><button className="ghost" onClick={()=>setBreakOpen(true)}><CirclePause/> Take a break</button></div><div className="session-layout"><aside className="session-rail"><span className="control-kicker">Focus state</span><div className="timer-orbit"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><motion.circle cx="60" cy="60" r="52" animate={{strokeDashoffset:327*(1-seconds/(16*60))}}/></svg><div><strong>{mm}:{ss}</strong><span>focus block</span></div></div><button className="timer-toggle" onClick={()=>setRunning(!running)}>{running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{running?'Pause':'Begin focus'}</button><span className="control-kicker tools-kicker">Study tools</span><div className="sound-mini"><div><Volume2/><span><strong>Soft blue</strong><small>focus sound</small></span></div><button aria-label="Toggle focus sound"><Music2/></button></div><div className="session-tabs"><button className={tab==='plan'?'active':''} onClick={()=>setTab('plan')}><ListChecks/>Plan</button><button className={tab==='coach'?'active':''} onClick={()=>setTab('coach')}><MessageCircle/>Coach</button></div></aside><section className="workspace"><AnimatePresence mode="wait">{tab==='plan'?<motion.div key="plan" {...slideIn}><span className="eyebrow">Now focusing</span><h1>{current.title}</h1><p className="lead">{current.detail}</p><div className="material-canvas"><div className="canvas-top"><span><FileText/> Biology — Cell Systems</span><button className="icon-button canvas-more" aria-label="More material actions"><MoreHorizontal/></button></div><div className="note-preview"><Pill tone="soft">Cell membrane</Pill><h2>A boundary that makes decisions.</h2><p>The membrane is selectively permeable: it regulates the movement of substances into and out of the cell, helping preserve a stable internal environment.</p><div className="concept-map"><span>Environment</span><i/><strong>Cell membrane</strong><i/><span>Cell interior</span></div><div className="note-callout"><Sparkles/><span><strong>Think before revealing</strong>What would happen if every substance could pass through freely?</span></div></div></div><div className="confidence-response"><div><span className="eyebrow">Your response</span><p>Choose the signal that matches your understanding.</p></div><div className="segmented-choice-row"><SegmentedChoice label="Not yet" selected={confidence==='not-yet'} onClick={()=>setConfidence('not-yet')}/><SegmentedChoice label="Getting there" selected={confidence==='getting-there'} onClick={()=>setConfidence('getting-there')}/><SegmentedChoice label="Got it" selected={confidence==='got-it'} onClick={()=>setConfidence('got-it')}/></div></div><div className="workspace-actions"><SecondaryButton onClick={()=>setTab('coach')}><MessageCircle/> I’m stuck</SecondaryButton><PrimaryButton onClick={()=>setTasks(ts=>ts.map(x=>x.id===current.id?{...x,done:true}:x))}><Check/> Mark complete</PrimaryButton></div><div className="mini-tasks">{tasks.map((t,i)=><button key={t.id} className={t.done?'done':''} onClick={()=>setTasks(ts=>ts.map(x=>x.id===t.id?{...x,done:!x.done}:x))}><span>{t.done?<Check/>:i+1}</span><b>{t.title}</b><small>{t.minutes}m</small></button>)}</div></motion.div>:<motion.div key="coach" {...slideIn} className="coach"><Pill tone="soft"><Brain size={14}/> Socratic coach</Pill><h1>Let’s work it out<br/><em>together.</em></h1><div className="chat-feed">{chat.map((m,i)=><motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} key={i} className={m.who}>{m.text}</motion.div>)}</div><div className="prompt-chips"><button onClick={()=>setMessage('Give me a first hint')}>Give me a first hint</button><button onClick={()=>setMessage('Check my reasoning')}>Check my reasoning</button><button onClick={()=>setMessage('Explain it differently')}>Explain it differently</button></div><div className="chat-box"><textarea aria-label="Message your StudyNous coach" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Show me where your thinking got stuck…" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button aria-label="Send" onClick={send}><Send/></button></div><p className="coach-rule"><Sparkles/> Guidance first. Direct answers only after you’ve tried.</p></motion.div>}</AnimatePresence></section><aside className="session-tools"><span className="eyebrow">Session tools</span><button onClick={()=>go('quiz')}><span className="tool-icon peach"><Target/></span><span><strong>Quick quiz</strong><small>Test this material</small></span><ArrowRight/></button><button onClick={()=>go('cards')}><span className="tool-icon aqua"><RotateCcw/></span><span><strong>Flashcards</strong><small>Recall key ideas</small></span><ArrowRight/></button><div className="progress-ring"><strong>{Math.round(tasks.filter(t=>t.done).length/tasks.length*100)}%</strong><span>session progress</span></div></aside></div>
    <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page>;
}

function PlanBoardScreen({ go, tasks }: { go:(r:Route)=>void; tasks:Task[] }) {
  const reduceMotion = useReducedMotion();
  const questIcons = [<BookOpen/>, <MessageCircle/>, <Target/>, <FileText/>];
  return <><Page className="plan-result-page">
    <div className="subnav plan-result-subnav"><button className="back" onClick={()=>go('setup')}><ArrowLeft/>Back</button><div className="plan-result-steps" aria-hidden="true"><span/><span/><span/><span/></div><span className="step-label">{tasks.length} quests</span></div>
    <section className="plan-result-hero" aria-labelledby="plan-result-title">
      <div className="plan-result-copy"><h1 id="plan-result-title">Your plan<br/><em>is ready.</em></h1><p>A focused 50-minute session,<br/>built from your material,<br/>for real progress.</p></div>
      <img className="plan-result-collage" src="/collage-web/plan-space-collage.png" width="1374" height="1145" decoding="async" alt="Space-themed study collage with an astronaut, planets and handwritten learning notes"/>
    </section>
    <section className="plan-result-board" aria-label="Your four-part study plan">
      <div className="plan-result-grid">
        {tasks.map((t,i)=><motion.button type="button" className={`plan-note plan-note-${i+1}`} key={t.id} onClick={()=>go('session')} whileHover={reduceMotion?undefined:{y:-5,rotate:0,scale:1.015}} whileTap={reduceMotion?{opacity:.86}:{scale:.985}} aria-label={`View details for ${t.title}`}>
          <span className={`plan-note-fastener fastener-${i+1}`} aria-hidden="true"/>
          <span className="plan-note-head"><span className="plan-note-number">{String(i+1).padStart(2,'0')}</span><span className="plan-note-icon" aria-hidden="true">{questIcons[i]}</span></span>
          <span className="plan-note-kind">{i===2?'Check understanding':'Focus block'} · {t.minutes} min</span>
          <strong>{t.title}</strong><span className="plan-note-detail">{t.detail}</span><span className="plan-note-link">View details <ArrowRight/></span>
        </motion.button>)}
      </div>
      <img className="plan-result-small-note" src="/collage-web/plan-small-steps-note.png" width="1024" height="1536" decoding="async" alt="Small steps, big progress"/>
    </section>
    <div className="plan-result-status"><CalendarDays aria-hidden="true"/><span><strong>Everything stays in this session</strong><small>Drag-free, ready when you are.</small></span><i aria-hidden="true"/></div>
  </Page><SetupActionPortal className="plan-start-portal"><button type="button" className="plan-result-start" onClick={()=>go('session')}>Start studying <ArrowRight aria-hidden="true"/></button></SetupActionPortal></>;
}

function CentralTabs({ go, active }: { go:(r:Route)=>void; active:'chat'|'cards'|'quiz' }) {
  return <div className="central-reference-tabs" role="tablist" aria-label="Study Central tools">
    <button role="tab" aria-selected={active==='chat'} className={active==='chat'?'active':''} onClick={()=>go('session')}><MessageCircle/>Chat</button>
    <button role="tab" aria-selected={active==='cards'} className={active==='cards'?'active':''} onClick={()=>go('cards')}><RotateCcw/>Flashcards</button>
    <button role="tab" aria-selected={active==='quiz'} className={active==='quiz'?'active':''} onClick={()=>go('quiz')}><Target/>Quiz</button>
  </div>;
}

function StudyReferenceHeader({ go, active, onBreak, flashcards = false, collage = true }: { go:(r:Route)=>void; active:'chat'|'cards'|'quiz'; onBreak:()=>void; flashcards?:boolean; collage?:boolean }) {
  return <>
    <div className="central-reference-top"><button className="reference-back" onClick={()=>go('home')}><ArrowLeft/> Back</button><div className="reference-progress-lines" aria-label="Study Central step 3 of 3"><i/><i/><i/><i/></div></div>
    <div className="central-reference-heading">
      {createPortal(<button className="reference-break reference-break-floating" onClick={onBreak}><CirclePause/> Take a break</button>,document.body)}
      {!flashcards&&collage&&<div className="central-collage-wrap" aria-hidden="true">
        <img className="central-reference-collage" src="/collage-web/study-central-botanical-collage.png" alt=""/>
        <span className="collage-checklist">✓ Small<br/>✓ Steps<br/>✓ Big<br/>✓ Progress.</span>
      </div>}
    </div>
    <CentralTabs go={go} active={active}/>
  </>;
}

function LegacyStudyCentralScreen({ go, timerSeconds, timerRunning, onToggleTimer, onResetTimer }: { go:(r:Route)=>void; timerSeconds:number; timerRunning:boolean; onToggleTimer:()=>void; onResetTimer:()=>void }) {
  const [breakOpen,setBreakOpen]=useState(false); const [message,setMessage]=useState(''); const [chat,setChat]=useState([{who:'ai',text:'That’s a great question. Let’s think it through together. What do you already know about this topic? Try walking me through your understanding, and I’ll help you build from there.'},{who:'me',text:'I know that cells have a nucleus and mitochondria, but I’m not sure how they work together.'},{who:'ai',text:'Great start! Can you tell me what each of those parts does individually? We’ll then explore how they work together.'}]);
  const feedRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{const feed=feedRef.current;if(feed)feed.scrollTop=feed.scrollHeight},[chat]);
  const mm=String(Math.floor(timerSeconds/60)).padStart(2,'0'),ss=String(timerSeconds%60).padStart(2,'0');
  const send=()=>{if(!message.trim())return;setChat(c=>[...c,{who:'me',text:message},{who:'ai',text:'Start by naming what the cell needs to achieve here. Which structure has a job that matches that need?'}]);setMessage('')};
  return <Page className="reference-page">
    <StudyReferenceHeader go={go} active="chat" onBreak={()=>setBreakOpen(true)}/>
    <section className="central-chat-reference">
      <div ref={feedRef} className="central-chat-reference-feed" role="log" aria-live="polite" aria-label="Conversation with StudyNous coach">{chat.map((m,i)=><motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} key={i} className={`reference-message ${m.who}`}>
        {m.who==='ai'?<span className="coach-message-icon"><Brain/></span>:<span className="user-message-mark">D</span>}
        <span className="message-label">{m.who==='ai'?'Study coach':'You'}</span>
        <span className="reference-message-sheet"><span className="message-copy">{m.text}</span>{m.who==='me'&&<time>10:24 AM</time>}</span>
      </motion.div>)}</div>
      <div className="reference-composer"><textarea aria-label="Message your StudyNous coach" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Ask your StudyNous coach…" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button aria-label="Send message" onClick={send}><Send/></button></div>
      <p className="reference-rule"><Sparkles/> Guidance first. Direct answers after you’ve tried.</p>
    </section>
    <section className="central-reference-utilities"><button className="reference-utility focus-sound" onClick={()=>go('sounds')}><Headphones/><span><small>Keep the atmosphere</small><strong>Focus sounds</strong><em>Soft blue · balanced concentration</em></span><ArrowRight/></button><div className={`reference-utility active-session ${timerRunning?'is-running':''}`}><div className="active-session-ring" style={{'--timer-progress':`${100-(timerSeconds/(32*60+14))*100}%`} as CSSProperties} role="timer" aria-label={`${mm} minutes ${ss} seconds remaining`}><span>{mm}:{ss}</span></div><span><small>Current study block</small><strong>Active session</strong><em>{timerSeconds===0?'Block complete':timerRunning?'Focus is running':'Ready when you are'}</em></span><div className="timer-controls"><button type="button" className="reference-timer-toggle" onClick={onToggleTimer} aria-label={timerRunning?'Pause study timer':'Start study timer'}>{timerRunning?<Pause/>:<Play/>}</button><button type="button" className="reference-timer-reset" onClick={onResetTimer} aria-label="Reset study timer" title="Reset timer"><TimerReset/></button></div></div></section>
    <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence>
  </Page>;
}

function StudyCentralScreen({ go, bootstrap, tasks, setTasks, refresh, focusError, soundName, timerSeconds, timerRunning, onToggleTimer, onResetTimer }: { go: (r: Route) => void; bootstrap: AppBootstrap; tasks: Task[]; setTasks: React.Dispatch<React.SetStateAction<Task[]>>; refresh: () => Promise<AppBootstrap>; focusError: string; soundName: string; timerSeconds: number; timerRunning: boolean; onToggleTimer: () => void; onResetTimer: () => void }) {
  type Mode = 'socratic' | 'productive' | 'research';
  type Message = { who: 'ai' | 'me'; text: string; sources?: Array<{ title: string; uri: string }> };
  const [mode, setMode] = useState<Mode>('socratic');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [chat, setChat] = useState<Message[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [breakOpen, setBreakOpen] = useState(false);
  const [researchBreak, setResearchBreak] = useState<{ id: string; findings: string; sources: Array<{ title: string; uri: string }> } | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const storageKey = (chatMode: Mode) => `studynous:thread:${chatMode}`;
  const activeGoal = bootstrap.goals[0];
  const activeTask = tasks.find((task) => task.status === 'in_progress') ?? tasks.find((task) => !task.done && task.status === 'planned');
  const materialIds = bootstrap.materials.filter((material) => material.status === 'ready').slice(0, 5).map((material) => material.id);
  useEffect(() => {
    if (mode === 'research') return;
    const savedId = window.sessionStorage.getItem(storageKey(mode));
    setThreadId(savedId);
    setError('');
    if (!savedId) { setChat([]); return; }
    let mounted = true;
    api.get<{ thread: { id: string; mode: Mode }; messages: Array<{ role: 'user' | 'assistant'; content: string }> }>(`/api/chat/threads/${savedId}`)
      .then((saved) => { if (mounted) setChat(saved.messages.map((item) => ({ who: item.role === 'assistant' ? 'ai' : 'me', text: item.content }))); })
      .catch((cause: unknown) => { if (mounted) { setChat([]); setThreadId(null); window.sessionStorage.removeItem(storageKey(mode)); setError(explainAccessError(cause)); } });
    return () => { mounted = false; };
  }, [mode]);
  useEffect(() => { const feed = feedRef.current; if (feed) feed.scrollTop = feed.scrollHeight; }, [chat]);
  const mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const ss = String(timerSeconds % 60).padStart(2, '0');
  const send = async () => {
    const clean = message.trim();
    if (!clean || sending) return;
    setMessage('');
    setError('');
    setChat((current) => [...current, { who: 'me', text: clean }]);
    setSending(true);
    try {
      if (mode === 'research') {
        const result = await api.post<{ researchBreak: { id: string; findings: string; sources: Array<{ title: string; uri: string }> } }>('/api/research-breaks', { question: clean, studySessionId: activeTask?.id, goalId: activeGoal?.id, materialIds });
        setResearchBreak(result.researchBreak);
        setChat((current) => [...current, { who: 'ai', text: result.researchBreak.findings, sources: result.researchBreak.sources }]);
      } else {
        const result = await api.post<{ threadId: string; reply: { content: string } }>('/api/ai/chat', { threadId: threadId ?? undefined, message: clean, mode, goalId: activeGoal?.id, studySessionId: activeTask?.id, materialIds });
        setThreadId(result.threadId);
        window.sessionStorage.setItem(storageKey(mode), result.threadId);
        setChat((current) => [...current, { who: 'ai', text: result.reply.content }]);
      }
    } catch (cause) {
      setError(explainAccessError(cause));
    } finally {
      setSending(false);
    }
  };
  const returnToStudy = async () => {
    if (!researchBreak) return;
    try {
      await api.post(`/api/research-breaks/${researchBreak.id}/return`, {});
      setResearchBreak(null);
      setMode('socratic');
      setChat((current) => [...current, { who: 'ai', text: 'Research break saved. Your study thread and planned work are ready to continue.' }]);
    } catch (cause) { setError(explainAccessError(cause)); }
  };
  const completeTask = async () => {
    if (!activeTask) return;
    try {
      await api.post(`/api/study-sessions/${activeTask.id}/complete`, { actualMinutes: activeTask.minutes });
      const data = await refresh();
      setTasks(sessionsToTasks(data.sessions));
    } catch (cause) { setError(explainAccessError(cause)); }
  };
  return <Page className="reference-page">
    <StudyReferenceHeader go={go} active="chat" onBreak={() => setBreakOpen(true)} />
    <div className="chat-mode-switch" role="group" aria-label="Study companion mode">{(['socratic','productive','research'] as const).map((option) => <button type="button" key={option} aria-pressed={mode === option} onClick={() => { setMode(option); setResearchBreak(null); setError(''); }}>{option === 'socratic' ? 'Socratic coach' : option === 'productive' ? 'Study companion' : 'Research break'}</button>)}</div>
    <section className="central-chat-reference">
      {focusError && <p className="chat-api-error" role="alert">{focusError}</p>}
      {activeTask && <div className="current-study-task"><span><small>UP NEXT · {activeTask.minutes} MIN</small><strong>{activeTask.title}</strong></span><button type="button" onClick={() => void completeTask()} aria-label="Mark study task complete"><Check/></button></div>}
      <div ref={feedRef} className="central-chat-reference-feed" role="log" aria-live="polite" aria-label="Conversation with StudyNous coach">
        {!chat.length && <div className="chat-empty-state"><Brain/><p>{mode === 'research' ? 'What would you like to investigate during this break?' : mode === 'productive' ? 'Ask about a concept in your materials or study plan.' : 'Tell me what you understand so far. I’ll guide you with a useful question.'}</p></div>}
        {chat.map((item, index) => <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} key={`${index}-${item.who}`} className={`reference-message ${item.who}`}>
          {item.who === 'ai' ? <span className="coach-message-icon"><Brain/></span> : <span className="user-message-mark">D</span>}
          <span className="message-label">{item.who === 'ai' ? 'StudyNous' : 'You'}</span>
          <span className="reference-message-sheet"><span className="message-copy">{item.text}</span>{item.sources?.length ? <span className="research-sources">Sources: {item.sources.map((source) => <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer">{source.title}</a>)}</span> : null}</span>
        </motion.div>)}
        {sending && <p className="chat-loading" role="status">StudyNous is thinking from your context…</p>}
      </div>
      {error && <p className="chat-api-error" role="alert">{error}</p>}
      {researchBreak && <button type="button" className="research-return-button" onClick={() => void returnToStudy()}>Return to planned study <ArrowRight/></button>}
      <div className="reference-composer"><textarea aria-label="Message your StudyNous coach" value={message} onChange={(event) => setMessage(event.target.value)} placeholder={mode === 'research' ? 'What are you curious about?' : 'Ask your StudyNous coach…'} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} /><button type="button" aria-label="Send message" disabled={sending || !message.trim()} onClick={() => void send()}><Send/></button></div>
      <p className="reference-rule"><Sparkles/> {mode === 'socratic' ? 'Guidance first. Direct answers after you’ve tried.' : mode === 'research' ? 'A short research detour; your study context stays here.' : 'Grounded in your material, goals, and progress.'}</p>
    </section>
    <section className="central-reference-utilities"><button className="reference-utility focus-sound" onClick={() => go('sounds')}><Headphones/><span><small>Keep the atmosphere</small><strong>Focus sounds</strong><em>{soundName} · balanced concentration</em></span><ArrowRight/></button><div className={`reference-utility active-session ${timerRunning ? 'is-running' : ''}`}><div className="active-session-ring" style={{ '--timer-progress': `${100 - (timerSeconds / (32 * 60 + 14)) * 100}%` } as CSSProperties} role="timer" aria-label={`${mm} minutes ${ss} seconds remaining`}><span>{mm}:{ss}</span></div><span><small>Current study block</small><strong>{activeTask?.title ?? 'Active session'}</strong><em>{timerSeconds === 0 ? 'Block complete' : timerRunning ? 'Focus is running' : 'Ready when you are'}</em></span><div className="timer-controls"><button type="button" className="reference-timer-toggle" onClick={onToggleTimer} aria-label={timerRunning ? 'Pause study timer' : 'Start study timer'}>{timerRunning ? <Pause/> : <Play/>}</button><button type="button" className="reference-timer-reset" onClick={onResetTimer} aria-label="Reset study timer" title="Reset timer"><TimerReset/></button></div></div></section>
    <AnimatePresence>{breakOpen && <BreakModal close={() => setBreakOpen(false)}/>}</AnimatePresence>
  </Page>;
}

function BreakModal({close}:{close:()=>void}) { const [mins,setMins]=useState(5);return <motion.div className="modal-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><motion.div className="break-modal" initial={{opacity:0,scale:.9,y:24}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:.94,y:12}} transition={{type:'spring',stiffness:280,damping:30}}><div className="break-sky"><Cloud/><span/><span/></div><Pill tone="soft">A deliberate pause</Pill><h2>Let your mind<br/><em>breathe.</em></h2><p>A short break protects the quality of your next focus block.</p><div className="break-options">{[5,7,10].map(x=><button aria-pressed={mins===x} className={mins===x?'selected':''} onClick={()=>setMins(x)} key={x}><strong>{x}</strong><span>min</span>{mins===x&&<Check aria-hidden="true"/>}</button>)}</div><PrimaryButton className="wide" onClick={close}>Start {mins}-minute break <TimerReset/></PrimaryButton><TertiaryButton onClick={close}>Not now</TertiaryButton></motion.div></motion.div> }

function QuizScreen({go}:{go:(r:Route)=>void}) { const [index,setIndex]=useState(0);const [selected,setSelected]=useState<number|null>(null);const [score,setScore]=useState(0);const [finished,setFinished]=useState(false);const [breakOpen,setBreakOpen]=useState(false);const q=quizQuestions[index];const choose=(i:number)=>{if(selected!==null)return;setSelected(i);if(i===q.answer)setScore(s=>s+1)}; const next=()=>{if(index===quizQuestions.length-1)setFinished(true);else{setIndex(i=>i+1);setSelected(null)}};return <Page className="reference-page"><StudyReferenceHeader go={go} active="quiz" onBreak={()=>setBreakOpen(true)}/><div className="reference-progress"><span>Checkpoint quiz</span><div>{quizQuestions.map((_,i)=><i key={i} className={i<=index?'active':''}/>)}</div><strong>{index+1} / {quizQuestions.length}</strong></div><div className="quiz-reference-shell">{!finished?<motion.section key={index} {...slideIn} className="quiz-reference-card"><span className="reference-kicker">One clear question</span><h1>{q.q}</h1><p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p><div className="answers reference-answers">{q.options.map((o,i)=><button key={o} onClick={()=>choose(i)} className={selected===null?'':i===q.answer?'correct':i===selected?'wrong':'muted'}><span>{String.fromCharCode(65+i)}</span>{o}{selected!==null&&i===q.answer&&<Check/>}</button>)}</div>{selected!==null&&<motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="reference-feedback"><Sparkles/><span><strong>{selected===q.answer?'Exactly.':'Not quite—use the relationship.'}</strong>{selected===q.answer?'You matched the organelle to its energy role.':q.hint}</span></motion.div>}<button className="reference-primary" disabled={selected===null} onClick={next}>{index===quizQuestions.length-1?'See result':'Next question'}<ArrowRight/></button></motion.section>:<section className="quiz-reference-card result-reference-card"><div className="result-orb"><Check/></div><span className="reference-kicker">Checkpoint complete</span><h1>{score}/{quizQuestions.length} <em>understood</em></h1><p>You connected the core systems. One relationship should return in your next spaced review.</p><button className="reference-primary" onClick={()=>go('session')}>Return to session <ArrowRight/></button></section>}</div><AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page> }

function CardsScreen({go}:{go:(r:Route)=>void}) { const [index,setIndex]=useState(0);const [flipped,setFlipped]=useState(false);const [known,setKnown]=useState(0);const [breakOpen,setBreakOpen]=useState(false);const next=(yes:boolean)=>{if(yes)setKnown(x=>x+1);setFlipped(false);setTimeout(()=>setIndex(i=>(i+1)%cards.length),130)};return <Page className="reference-page"><StudyReferenceHeader go={go} active="cards" onBreak={()=>setBreakOpen(true)}/><div className="reference-progress"><span>Active recall</span><div>{cards.map((_,i)=><i key={i} className={i<=index?'active':''}/>)}</div><strong>{index+1} / {cards.length}</strong></div><section className="flashcards-reference-shell"><div className="flashcards-reference-intro"><span className="reference-kicker">Biology · Cell systems</span><h1>Recall it before<br/><em>you reveal it.</em></h1><p>{known} remembered this round</p></div><div className="reference-deck-wrap">{[2,1].map(n=><div key={n} className={`reference-deck-ghost ghost-${n}`}/>)}<motion.button aria-label="Flip flashcard" className="reference-flashcard" onClick={()=>setFlipped(!flipped)} animate={{rotateY:flipped?180:0}} transition={{type:'spring',stiffness:210,damping:24}}><div className="reference-card-face front"><span className="reference-kicker">Concept {index+1}</span><Brain/><h2>{cards[index][0]}</h2><small>Tap to reveal</small></div><div className="reference-card-face back"><span className="reference-kicker">In your own words</span><Sparkles/><p>{cards[index][1]}</p><small>Tap to hide</small></div></motion.button></div><div className="reference-recall-actions"><button onClick={()=>next(false)}><RotateCcw/>Review again</button><button onClick={()=>next(true)}><Check/>I remembered</button></div></section><AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page> }

function CustomToolPrompt({kind,onCreate}:{kind:'flashcards'|'quiz';onCreate:(topic:string)=>void}) {
  const [topic,setTopic]=useState('');
  const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const clean=topic.trim();if(!clean)return;onCreate(clean)};
  return <form className="custom-tool-prompt" onSubmit={submit}>
    <label htmlFor={`custom-${kind}`}>Make your own {kind}</label>
    <div><input id={`custom-${kind}`} value={topic} onChange={event=>setTopic(event.target.value)} placeholder={`What should your ${kind} cover?`}/><button type="submit" aria-label={`Create custom ${kind}`}><WandSparkles/></button></div>
  </form>;
}

function LegacyQuizWorkspaceScreen({go}:{go:(r:Route)=>void}) {
  const [index,setIndex]=useState(0); const [selected,setSelected]=useState<number|null>(null); const [score,setScore]=useState(0); const [finished,setFinished]=useState(false); const [breakOpen,setBreakOpen]=useState(false); const [customTopic,setCustomTopic]=useState('');
  const questions=customTopic?[{q:`Which approach would best help you understand ${customTopic}?`,options:['Define it clearly and connect it to one example','Memorise a phrase without context','Collect unrelated facts','Guess from the wording alone'],answer:0,hint:`Connect ${customTopic} to a clear definition and a concrete example.`}]:quizQuestions;
  const q=questions[index];
  const choose=(answer:number)=>{if(selected!==null)return;setSelected(answer);if(answer===q.answer)setScore(value=>value+1)};
  const next=()=>{if(index===questions.length-1)setFinished(true);else{setIndex(value=>value+1);setSelected(null)}};
  const createQuiz=(topic:string)=>{setCustomTopic(topic);setIndex(0);setSelected(null);setScore(0);setFinished(false)};
  return <Page className="reference-page tool-reference-page quiz-reference-page">
    <StudyReferenceHeader go={go} active="quiz" onBreak={()=>setBreakOpen(true)} collage={false}/>
    <section className="quiz-tool-reference">
      <div className="quiz-topic-prompt"><CustomToolPrompt kind="quiz" onCreate={createQuiz}/></div>
      <div className="reference-progress" aria-label={`Question ${index+1} of ${questions.length}`}>
        <span>{customTopic?`Custom quiz · ${customTopic}`:'Checkpoint quiz'}</span>
        <div>{questions.map((_,itemIndex)=><i key={itemIndex} className={itemIndex<=index?'active':''}/>)}</div>
        <strong>{index+1} / {questions.length}</strong>
      </div>
      <div className="quiz-reference-shell">
        {!finished?<motion.section key={`${customTopic}-${index}`} {...slideIn} className="quiz-reference-card">
          <header className="quiz-sheet-heading">
            <div><span className="reference-kicker">{customTopic||'Biology · Cell systems'}</span><h2>Checkpoint <em>quiz.</em></h2></div>
            <img src="/collage-web/quiz-learning-cutout.png" alt="" aria-hidden="true"/>
          </header>
          <span className="quiz-question-label">One clear question</span>
          <h1>{q.q}</h1>
          <p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p>
          <div className="answers reference-answers">
            {q.options.map((option,answerIndex)=><button type="button" key={option} onClick={()=>choose(answerIndex)} className={selected===null?'':answerIndex===q.answer?'correct':answerIndex===selected?'wrong':'muted'}><span>{String.fromCharCode(65+answerIndex)}</span>{option}{selected!==null&&answerIndex===q.answer&&<Check aria-hidden="true"/>}</button>)}
          </div>
          {selected!==null&&<motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="reference-feedback" role="status"><Sparkles aria-hidden="true"/><span><strong>{selected===q.answer?'Exactly.':'Not quite—use the relationship.'}</strong>{selected===q.answer?'You chose the most useful learning approach.':q.hint}</span></motion.div>}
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

function LegacyCardsWorkspaceScreen({go}:{go:(r:Route)=>void}) {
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
      title:customTopic||'Biology · Cell biology',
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
    <StudyReferenceHeader go={go} active="cards" onBreak={()=>setBreakOpen(true)} flashcards/>
    <section className="cards-tool-reference">
      <div className="cards-reference-hero">
        <div className="cards-reference-copy">
          <span className="reference-kicker">{customTopic?customTopic:'Biology · Cell biology'}</span>
          <h1>Flashcards<br/><em>for your review.</em></h1>
        </div>
        <img className="cards-reference-art" src="/flashcard-classical-bust.png" alt="Classical bust collage with a golden sun and navy star"/>
      </div>
      <CustomToolPrompt kind="flashcards" onCreate={createCards}/>
      <section className="flashcards-reference-shell">
        <p className="cards-reference-hint">Tap the card to flip. Keep going!</p>
        <div className="reference-deck-wrap">
          <img className="cards-paper-stack" src="/flashcard-paper-stack.png" alt="" aria-hidden="true"/>
          <span className="cards-deck-count">{index+1} / {cardCount}</span>
          {finished?<div className="cards-finish-message" role="status" aria-live="polite">
            <CheckCircle2 aria-hidden="true"/>
            <span className="reference-kicker">Review complete</span>
            <p>GOOD JOB! THIS WILL NOW GET SAVED IN THE LIBRARY. FEEL FREE TO REVISE AT ANY TIME.</p>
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

function QuizWorkspaceScreen({ go, bootstrap, refresh }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap> }) {
  type Question = { id: string; prompt: string; options: string[]; position: number };
  type QuizResult = { attempt: { score: number; total: number }; feedback: Array<{ questionId: string; selectedIndex: number; correct: boolean; hint: string; explanation: string }> };
  const [quizId, setQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [hint, setHint] = useState('');
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [breakOpen, setBreakOpen] = useState(false);
  const materialIds = bootstrap.materials.filter((material) => material.status === 'ready').slice(0, 5).map((material) => material.id);
  const activeGoal = bootstrap.goals[0];
  const question = questions[index];
  const createQuiz = async (topic: string) => {
    setBusy(true); setError(''); setHint(''); setResult(null); setQuestions([]); setAnswers({});
    try {
      const generated = await api.post<{ quiz: { id: string; title: string }; questions: Question[] }>('/api/ai/quizzes', { topic, count: 5, materialIds, goalId: activeGoal?.id });
      setQuizId(generated.quiz.id); setQuizTitle(generated.quiz.title); setQuestions(generated.questions); setIndex(0);
    } catch (cause) { setError(explainAccessError(cause)); }
    finally { setBusy(false); }
  };
  const showHint = async () => {
    if (!quizId || !question) return;
    setBusy(true); setError('');
    try { const response = await api.get<{ hint: string }>(`/api/quizzes/${quizId}/questions/${question.id}/hint`); setHint(response.hint); }
    catch (cause) { setError(explainAccessError(cause)); }
    finally { setBusy(false); }
  };
  const advance = async () => {
    if (!question || answers[question.id] === undefined) { setError('Choose an answer before continuing.'); return; }
    if (index < questions.length - 1) { setIndex((current) => current + 1); setHint(''); setError(''); return; }
    if (!quizId) return;
    setBusy(true); setError('');
    try {
      const attempt = await api.post<QuizResult>(`/api/quizzes/${quizId}/attempts`, { answers: questions.map((item) => ({ questionId: item.id, selectedIndex: answers[item.id] })) });
      setResult(attempt);
      await refresh();
    } catch (cause) { setError(explainAccessError(cause)); }
    finally { setBusy(false); }
  };
  return <Page className="reference-page tool-reference-page quiz-reference-page"><StudyReferenceHeader go={go} active="quiz" onBreak={() => setBreakOpen(true)} collage={false}/><section className="quiz-tool-reference"><div className="quiz-topic-prompt"><CustomToolPrompt kind="quiz" onCreate={(topic) => void createQuiz(topic)}/></div>
    {error && <p className="chat-api-error" role="alert">{error}</p>}
    {!questions.length ? <div className="quiz-reference-card quiz-empty-state"><Brain/><h2>{busy ? 'Building your quiz…' : 'Make a quiz from a topic or your materials'}</h2><p>Generated questions are saved and your answers will shape future reviews.</p></div> : result ? <section className="quiz-reference-card result-reference-card"><div className="result-orb"><Check/></div><span className="reference-kicker">{quizTitle || 'Quiz complete'}</span><h1>{result.attempt.score}/{result.attempt.total} <em>correct</em></h1><p>Your result updated topic mastery and spaced reviews.</p><div className="quiz-result-feedback">{questions.map((item) => { const feedback = result.feedback.find((entry) => entry.questionId === item.id); return <article key={item.id}><strong>{feedback?.correct ? 'Correct' : 'Review this idea'} · {item.prompt}</strong><p>{feedback?.explanation || feedback?.hint}</p></article>; })}</div><button type="button" className="reference-primary" onClick={() => { setQuestions([]); setResult(null); setQuizId(null); }}>Create another quiz <ArrowRight/></button></section> : <>
      <div className="reference-progress" aria-label={`Question ${index + 1} of ${questions.length}`}><span>{quizTitle || 'Study quiz'}</span><div>{questions.map((item, itemIndex) => <i key={item.id} className={itemIndex <= index ? 'active' : ''}/>)}</div><strong>{index + 1} / {questions.length}</strong></div>
      <motion.section key={question.id} {...slideIn} className="quiz-reference-card"><header className="quiz-sheet-heading"><div><span className="reference-kicker">{activeGoal?.subject || 'Your study material'}</span><h2>Checkpoint <em>quiz.</em></h2></div><img src="/collage-web/quiz-learning-cutout.png" alt="" aria-hidden="true"/></header><span className="quiz-question-label">One clear question</span><h1>{question.prompt}</h1><p className="quiz-reference-prompt">Choose the answer that feels most grounded in the material.</p><div className="answers reference-answers">{question.options.map((option, optionIndex) => <button type="button" key={option} aria-pressed={answers[question.id] === optionIndex} onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} className={answers[question.id] === optionIndex ? 'selected' : ''}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div><button type="button" className="quiz-hint-button" disabled={busy} onClick={() => void showHint()}><Sparkles/>{hint ? 'Hint shown' : 'Give me a hint'}</button>{hint && <p className="reference-feedback" role="status">{hint}</p>}<button type="button" className="reference-primary" disabled={busy} onClick={() => void advance()}>{busy ? 'Saving…' : index === questions.length - 1 ? 'See result' : 'Next question'}<ArrowRight/></button></motion.section>
    </>}
    </section><AnimatePresence>{breakOpen && <BreakModal close={() => setBreakOpen(false)}/>}</AnimatePresence></Page>;
}

function CardsWorkspaceScreen({ go, bootstrap, refresh }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap> }) {
  type FlashcardRecord = { id: string; topicId?: string | null; front: string; back: string; position: number };
  const [deckId, setDeckId] = useState<string | null>(() => consumeSelectedFlashcardDeckId(window.localStorage));
  const [deckTitle, setDeckTitle] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [deckCards, setDeckCards] = useState<FlashcardRecord[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [breakOpen, setBreakOpen] = useState(false);
  const materialIds = bootstrap.materials.filter((material) => material.status === 'ready').slice(0, 5).map((material) => material.id);
  const activeGoal = bootstrap.goals[0];
  useEffect(() => {
    if (!deckId) return;
    let mounted = true;
    api.get<{ deck: { id: string; title: string }; cards: FlashcardRecord[] }>(`/api/decks/${deckId}`)
      .then((saved) => { if (mounted) { setDeckTitle(saved.deck.title); setDeckCards(saved.cards); } })
      .catch((cause: unknown) => { if (mounted) setError(explainAccessError(cause)); });
    return () => { mounted = false; };
  }, [deckId]);
  const createCards = async (topic: string) => {
    setBusy(true); setError(''); setDeckCards([]); setDeckId(null); setFinished(false); setIndex(0); setFlipped(false); setRemembered(0);
    try {
      const generated = await api.post<{ deck: { id: string; title: string }; cards: FlashcardRecord[] }>('/api/ai/flashcards', { topic, count: 12, materialIds, goalId: activeGoal?.id });
      setDeckId(generated.deck.id); setDeckTitle(generated.deck.title); setCustomTopic(topic); setDeckCards(generated.cards);
    } catch (cause) { setError(explainAccessError(cause)); }
    finally { setBusy(false); }
  };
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
  return <Page className="reference-page tool-reference-page flashcards-reference-page"><StudyReferenceHeader go={go} active="cards" onBreak={() => setBreakOpen(true)} flashcards/><section className="cards-tool-reference">
    <div className="cards-reference-hero"><div className="cards-reference-copy"><span className="reference-kicker">{customTopic || activeGoal?.subject || 'Your study material'}</span><h1>Flashcards<br/><em>for your review.</em></h1></div><img className="cards-reference-art" src="/flashcard-classical-bust.png" alt="Classical bust collage with a golden sun and navy star"/></div>
    <CustomToolPrompt kind="flashcards" onCreate={(topic) => void createCards(topic)}/>
    {error && <p className="chat-api-error" role="alert">{error}</p>}
    {!deckCards.length ? <div className="flashcards-reference-shell cards-empty-state"><Brain/><h2>{busy ? 'Making your cards…' : 'Create a deck from a topic or your materials'}</h2><p>Your cards are saved to the Library as soon as they are created.</p></div> : <>
      <section className="flashcards-reference-shell"><p className="cards-reference-hint">Tap the card to flip. Keep going!</p><div className="reference-deck-wrap"><img className="cards-paper-stack" src="/flashcard-paper-stack.png" alt="" aria-hidden="true"/><span className="cards-deck-count">{finished ? deckCards.length : index + 1} / {deckCards.length}</span>{finished ? <div className="cards-finish-message" role="status" aria-live="polite"><CheckCircle2 aria-hidden="true"/><span className="reference-kicker">Review complete</span><p>GOOD JOB! THIS WILL NOW GET SAVED IN THE LIBRARY. FEEL FREE TO REVISE AT ANY TIME.</p><small>{remembered} cards marked remembered · deck saved: {deckTitle}</small><button type="button" onClick={() => go('library')}>Open Library <ArrowRight aria-hidden="true"/></button></div> : current ? <motion.button type="button" aria-label={flipped ? 'Hide flashcard answer' : 'Reveal flashcard answer'} className="reference-flashcard" onClick={() => setFlipped((value) => !value)} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 210, damping: 24 }}><div className="reference-card-face front"><span className="reference-kicker">Concept {index + 1}</span><Brain/><h2>{current.front}</h2><span className="cards-card-underline"/><small>Tap to reveal</small></div><div className="reference-card-face back"><span className="reference-kicker">The idea</span><Sparkles/><p className="cards-card-definition">{current.back}</p><small>Rate your recall below</small></div></motion.button> : null}</div></section>
      {!finished && <div className="cards-reference-controls flashcard-rating-controls"><button type="button" className="cards-previous" disabled={index === 0 || busy} onClick={() => { setIndex((value) => Math.max(0, value - 1)); setFlipped(false); }}>Previous</button>{!flipped ? <button type="button" className="cards-flip" onClick={() => setFlipped(true)}>Reveal <ArrowRight/></button> : <><button type="button" className="cards-previous" disabled={busy} onClick={() => void review('again')}>Again</button><button type="button" className="cards-previous" disabled={busy} onClick={() => void review('hard')}>Hard</button><button type="button" className="cards-flip" disabled={busy} onClick={() => void review('good')}>Good <ArrowRight/></button><button type="button" className="cards-flip" disabled={busy} onClick={() => void review('easy')}>Easy <Check/></button></>}</div>}
      <div className="cards-reference-progress" aria-label={`Flashcard ${finished ? deckCards.length : index + 1} of ${deckCards.length}`}><span><i style={{ width: `${((finished ? deckCards.length : index + 1) / deckCards.length) * 100}%` }}/></span><strong>{finished ? deckCards.length : index + 1} / {deckCards.length}</strong></div>
    </>}
  </section><AnimatePresence>{breakOpen && <BreakModal close={() => setBreakOpen(false)}/>}</AnimatePresence></Page>;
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
        <span className="calendar-eyebrow">Personal study rhythm</span>
        <h1>Your month,<br/><em>with room to<br/>live.</em></h1>
        <p>Small steps make space for brighter days.</p>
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
        <p>Progress<br/>over perfection.</p>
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

function CalendarScreen({ bootstrap, go, onCreated }: { bootstrap: AppBootstrap; go: (r: Route) => void; onCreated: () => Promise<AppBootstrap> }) {
  const [visibleMonth, setVisibleMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [sessions, setSessions] = useState(bootstrap.sessions);
  const [goals, setGoals] = useState(bootstrap.goals);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const days = useMemo(() => buildMonthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth()), [visibleMonth]);
  const today = new Date();
  const keyForDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const keyForTimestamp = (timestamp: string) => keyForDate(new Date(timestamp));
  const selectedKey = keyForDate(selectedDate);
  const selectedIsToday = selectedKey === keyForDate(today);
  const loadMonth = async () => {
    const start = keyForDate(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1));
    const end = keyForDate(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0));
    setLoading(true);
    setError('');
    try {
      const result = await api.get<{ sessions: AppBootstrap['sessions']; goals: AppBootstrap['goals'] }>(`/api/calendar?start=${start}&end=${end}`);
      setSessions(result.sessions);
      setGoals(result.goals);
    } catch (cause) {
      setError(explainAccessError(cause));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void loadMonth(); }, [visibleMonth]);
  const changeMonth = (amount: number) => {
    const next = addCalendarMonths(visibleMonth, amount);
    setVisibleMonth(next);
    setSelectedDate((date) => new Date(next.getFullYear(), next.getMonth(), Math.min(date.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate())));
  };
  const daySessions = sessions.filter((session) => keyForTimestamp(session.scheduledAt) === selectedKey);
  const dayGoals = goals.filter((goal) => goal.deadline.slice(0, 10) === selectedKey);
  const markSession = async (id: string, status: 'complete' | 'miss') => {
    try {
      if (status === 'complete') await api.post(`/api/study-sessions/${id}/complete`, { actualMinutes: 0 });
      else await api.post(`/api/study-sessions/${id}/miss`, {});
      const data = await onCreated();
      setSessions(data.sessions);
      await loadMonth();
    } catch (cause) {
      setError(explainAccessError(cause));
    }
  };
  return <Page className="study-calendar-page">
    <section className="calendar-intro"><div className="calendar-intro-copy"><span className="calendar-eyebrow">Personal study rhythm</span><h1>Your month,<br/><em>with room to<br/>live.</em></h1><p>Your AI study plan, arranged for real life.</p></div><img className="calendar-collage" src="/collage-web/calendar-week-cutout.png" alt="" aria-hidden="true"/></section>
    <section className="calendar-sheet" aria-label={`${formatCalendarMonth(visibleMonth)} calendar`}>
      <div className="calendar-head"><div><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft/></button><h2>{formatCalendarMonth(visibleMonth)}</h2><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight/></button></div><button type="button" className="calendar-today-button" onClick={() => { const now = new Date(); setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDate(now); }}>Today</button></div>
      <div className="weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="month-grid">{days.map((day, index) => {
        const date = day === null ? null : new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
        const key = date ? keyForDate(date) : '';
        const hasSessions = !!key && sessions.some((session) => keyForTimestamp(session.scheduledAt) === key);
        const hasDeadline = !!key && goals.some((goal) => goal.deadline.slice(0, 10) === key);
        const selected = key === selectedKey;
        const isToday = !!date && key === keyForDate(today);
        return <button type="button" aria-label={date ? `${formatCalendarDate(date)}${hasSessions ? ', study sessions' : ''}${hasDeadline ? ', goal deadline' : ''}` : 'Empty calendar day'} aria-pressed={selected} key={index} onClick={() => date && setSelectedDate(date)} className={`${isToday ? 'today' : ''} ${selected ? 'selected' : ''} ${day === null ? 'outside' : ''} ${hasSessions ? 'has-session' : ''} ${hasDeadline ? 'has-deadline' : ''}`}><span>{day ?? ''}</span>{(hasSessions || hasDeadline) && <i aria-hidden="true"/>}</button>;
      })}</div>
      <p className="calendar-key"><i className="session-key"/> Study session <i className="deadline-key"/> Goal deadline</p>
    </section>
    <section className="agenda-sheet" aria-label={`Study agenda for ${formatCalendarDate(selectedDate)}`}>
      <header className="agenda-sheet-head"><div><span>{formatCalendarDate(selectedDate)}</span><h2>{selectedIsToday ? 'Today' : 'Study plan'}</h2></div><p>Progress<br/>over perfection.</p></header>
      {error && <p className="calendar-error" role="alert">{error}</p>}
      {loading ? <p className="calendar-loading" role="status">Loading your study plan…</p> : <div className="calendar-session-list">
        {dayGoals.map((goal) => <article className="calendar-goal-item" key={goal.id}><Target/><span><small>DEADLINE · {goal.subject || 'Study goal'}</small><strong>{goal.title}</strong></span></article>)}
        {daySessions.map((session) => <article className="calendar-session-item" key={session.id}><time>{new Date(session.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><span className={`calendar-kind-dot ${session.kind}`}/><div><strong>{session.title}</strong><small>{session.estimatedMinutes} min · {session.kind} · {session.status.replace('_', ' ')}</small></div>{['planned','in_progress'].includes(session.status) && <span className="calendar-session-actions"><button type="button" onClick={() => void markSession(session.id, 'complete')} aria-label={`Complete ${session.title}`} title="Complete session"><Check/></button><button type="button" onClick={() => void markSession(session.id, 'miss')} aria-label={`Mark ${session.title} missed and rebalance the plan`} title="Mark missed and rebalance"><X/></button></span>}</article>)}
        {!dayGoals.length && !daySessions.length && <div className="calendar-empty-state"><CalendarDays aria-hidden="true"/><p>{selectedIsToday ? 'Nothing planned for this day yet.' : 'No study sessions on this date.'}</p><small>Create a goal and StudyNous will build the schedule around its deadline.</small></div>}
      </div>}
      <button type="button" className="calendar-add-goal" onClick={() => go('setup')}><Plus/>Add a study goal</button>
    </section>
  </Page>;
}

function LegacyLibraryScreen({go}:{go:(r:Route)=>void}) {
  const docs=[['Biology — Cell Systems','2 files · studied today','blue'],['History — Industrialisation','4 files · 2 days ago','aqua'],['Mathematics — Functions','3 files · 5 days ago','peach'],['Chemistry — Bonding','1 file · 1 week ago','mint']];
  const [savedDecks]=useState(()=>getSavedFlashcardDecks(window.localStorage));
  return <Page><div className="section-header"><div><Pill tone="soft"><Library size={14}/> Your materials</Pill><h1>Everything you’ve learned,<br/><em>still connected.</em></h1></div><PrimaryButton onClick={()=>go('setup')}><Plus/>New session</PrimaryButton></div><div className="library-toolbar"><label><Search/><input aria-label="Search library" placeholder="Search subjects, notes, sessions…"/></label><button aria-label="Filter library"><Settings2/>Filter</button></div><div className="library-grid">
    {savedDecks.map(deck=><motion.button key={deck.id} className="library-card" whileHover={{y:-4}} whileTap={{scale:.985}} onClick={()=>{selectSavedFlashcardDeck(deck.id,window.localStorage);go('cards')}}><div className="folder-visual blue"><Brain/><span/><i/></div><Pill>Saved flashcards</Pill><h3>{deck.title}</h3><p>{deck.cards.length} cards · ready to revise</p><div><span>Review this set</span><ArrowRight/></div></motion.button>)}
    {docs.map((d,i)=><motion.button key={d[0]} className="library-card" whileHover={{y:-4}} whileTap={{scale:.985}} onClick={()=>go('session')}><div className={`folder-visual ${d[2]}`}><FileText/><span/><i/></div><Pill>{i===0?'Active':'Collection'}</Pill><h3>{d[0]}</h3><p>{d[1]}</p><div><span>{[8,5,7,4][i]} concepts</span><ArrowRight/></div></motion.button>)}
  </div></Page>;
}

function LibraryScreen({ go, bootstrap, refresh }: { go: (r: Route) => void; bootstrap: AppBootstrap; refresh: () => Promise<AppBootstrap> }) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const filteredMaterials = bootstrap.materials.filter((material) => `${material.title} ${material.originalName}`.toLowerCase().includes(query.toLowerCase()));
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
  return <Page><div className="section-header"><div><Pill tone="soft"><Library size={14}/> Your materials</Pill><h1>Everything you’ve learned,<br/><em>still connected.</em></h1></div><PrimaryButton disabled={busy} onClick={() => inputRef.current?.click()}><Plus/>{busy ? 'Uploading…' : 'Add material'}</PrimaryButton><input ref={inputRef} hidden type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md" onChange={(event) => void uploadFiles(event.target.files)}/></div><div className="library-toolbar"><label><Search/><input aria-label="Search library" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search subjects, notes, sessions…"/></label><span>{bootstrap.materials.length} materials · {bootstrap.decks.length} flashcard sets</span></div>
    {error && <p className="setup-error" role="alert">{error}</p>}
    <div className="library-grid">
      {bootstrap.decks.map((deck) => <motion.button type="button" key={deck.id} className="library-card" whileHover={{ y: -4 }} whileTap={{ scale: .985 }} onClick={() => { selectSavedFlashcardDeck(deck.id, window.localStorage); go('cards'); }}><div className="folder-visual blue"><Brain/><span/><i/></div><Pill>Saved flashcards</Pill><h3>{deck.title}</h3><p>{deck.cardCount} cards · {deck.dueCount} ready to revise</p><div><span>Review this set</span><ArrowRight/></div></motion.button>)}
      {filteredMaterials.map((material) => <article key={material.id} className="library-card library-material-card"><button type="button" className="library-material-open" onClick={() => void openMaterial(material.id)}><div className="folder-visual blue"><FileText/><span/><i/></div><Pill tone={material.status === 'ready' ? 'success' : 'soft'}>{material.status === 'ready' ? 'Analysed' : material.status}</Pill><h3>{material.title}</h3><p>{material.originalName} · {Math.max(.1, material.sizeBytes / 1024 / 1024).toFixed(1)} MB</p><div><span>{material.status === 'ready' ? `${material.summary || 'Open stored material'}` : 'Open uploaded material'}</span><ArrowRight/></div></button><button type="button" className="library-material-delete" aria-label={`Delete ${material.title}`} onClick={() => void removeMaterial(material.id)}><X size={16}/></button></article>)}
      {filteredMaterials.length === 0 && bootstrap.decks.length === 0 && <div className="library-empty" role="status"><FileText/><h2>{query ? 'No matching material' : 'Your library is ready'}</h2><p>{query ? 'Try a different search.' : 'Add your own notes or documents. StudyNous will use them to build your study tools.'}</p><button type="button" onClick={() => inputRef.current?.click()}><Upload/>Upload material</button></div>}
    </div>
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
          <span className="sound-reference-eyebrow">A little quiet, on purpose</span>
          <h1>Find your<br/><em>softer frequency.</em></h1>
          <p>Choose a gentle sound to hold the edges of your focus.</p>
        </div>
        <img src="/collage-web/focus-sounds-headphones-cutout.png" alt="" aria-hidden="true"/>
      </header>
      <section className={`sound-stage sound-reference-stage tone-${sounds[active].tone}`} aria-label={`${sounds[active].name} sound controls`}>
        <div className={`sound-sphere sound-sphere-${sounds[active].tone}`} aria-hidden="true"><div/><span/><i/></div>
        <div className="sound-selected-copy"><span className="eyebrow">Now selected</span><h2>{sounds[active].name}</h2><p>{sounds[active].description}</p></div>
        <PrimaryButton className="sound-main" onClick={()=>playing?onStop():onPlay(active)}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{playing?'Pause sound':'Play sound'}</PrimaryButton>
        <label className="volume-control"><Volume2/><input aria-label="Sound volume" type="range" min="0" max="100" value={volume} onChange={e=>onVolumeChange(+e.target.value)}/><span>{volume}%</span></label>
      </section>
      <section className="sound-list sound-reference-list">
        <div className="card-head"><div><span className="eyebrow">Five quiet textures</span><h3>Choose your atmosphere</h3></div></div>
        {sounds.map((sound,i)=><button type="button" key={sound.name} aria-pressed={active===i} className={active===i?'active':''} onClick={()=>onSelectSound(i)}>
          <span className={`sound-dot ${sound.tone}`} aria-hidden="true"/>
          <span className="sound-reference-label"><strong>{sound.name}</strong><small>{sound.description}</small></span>
          <span className="tiny-wave" aria-hidden="true">{[2,5,8,4,7,3].map((x,n)=><i key={n} style={{height:8+x*2}}/>)}</span>
          {active===i&&<Check aria-hidden="true"/>}
        </button>)}
      </section>
    </section>
  </Page>
}

function LegacyProgressScreen({go}:{go:(r:Route)=>void}) { return <Page><div className="profile-hero"><div className="profile-orb">D<span/></div><div><Pill tone="success"><Flame size={14}/> 6 day rhythm</Pill><h1>Your effort is becoming<br/><em>a system.</em></h1><p>Not a scorecard—just evidence that your study habits are getting clearer.</p></div></div><div className="progress-grid"><div className="glass-card stat-large"><span className="eyebrow">Deep focus · September</span><strong>14h <em>26m</em></strong><div className="monthly-bars">{[28,42,31,58,45,63,69,56,72,84,64,92].map((x,i)=><span key={i}><motion.i initial={{height:0}} animate={{height:`${x}%`}} transition={{delay:i*.04,duration:.65}}/></span>)}</div><p><Zap/> 18% more consistent than last month</p></div><div className="glass-card understanding"><div className="card-head"><div><span className="eyebrow">Understanding</span><h3>Topics strengthening</h3></div><Brain/></div>{[['Cell systems',88],['Industrialisation',72],['Functions',64]].map(([x,n])=><div className="topic-row" key={x}><span><strong>{x}</strong><small>{n}% secure</small></span><i><b style={{width:`${n}%`}}/></i></div>)}</div><div className="glass-card reflection"><Sparkles/><span className="eyebrow">Your pattern</span><h3>You retain more when you quiz before reviewing flashcards.</h3><p>StudyNous will keep that order in future sessions.</p></div><button className="start-card" onClick={()=>go('setup')}><Orb compact/><span><small>Keep the rhythm</small><strong>Start today’s session</strong></span><ArrowRight/></button></div></Page> }

function ProgressScreen({ go, refresh }: { go: (r: Route) => void; refresh: () => Promise<AppBootstrap> }) {
  type ProgressData = { activity: { completedSessions: number; focusedMinutes: number; materialsProcessed: number }; topics: Array<{ id: string; title: string; mastery: number; attempts: number }>; quizzes: { quizCount: number; score: number; total: number; accuracy: number }; dueFlashcards: number };
  const [data, setData] = useState<ProgressData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api.get<ProgressData>('/api/progress').then((result) => { if (active) setData(result); }).catch((cause: unknown) => { if (active) setError(explainAccessError(cause)); }); return () => { active = false; }; }, [refresh]);
  const hours = Math.floor((data?.activity.focusedMinutes ?? 0) / 60);
  const minutes = (data?.activity.focusedMinutes ?? 0) % 60;
  const masteryTopics = data?.topics ?? [];
  return <Page><div className="profile-hero"><div className="profile-orb">D<span/></div><div><Pill tone="success"><Flame size={14}/> {data?.activity.completedSessions ?? 0} sessions completed</Pill><h1>Your effort is becoming<br/><em>a system.</em></h1><p>Every session and retrieval attempt feeds the next version of your study plan.</p></div></div>{error && <p className="chat-api-error" role="alert">{error}</p>}<div className="progress-grid"><div className="glass-card stat-large"><span className="eyebrow">Focused study · all time</span><strong>{hours}h <em>{minutes}m</em></strong><div className="monthly-bars" aria-label="Topic mastery levels">{masteryTopics.slice(0, 12).map((topic) => <span key={topic.id} title={`${topic.title}: ${Math.round(Number(topic.mastery) * 100)}%`}><motion.i initial={{height:0}} animate={{height:`${Math.max(8, Number(topic.mastery) * 100)}%`}} transition={{duration:.5}}/></span>)}</div><p><Zap/> {data?.activity.materialsProcessed ?? 0} materials · {data?.quizzes.quizCount ?? 0} quiz attempts</p></div><div className="glass-card understanding"><div className="card-head"><div><span className="eyebrow">Understanding</span><h3>{masteryTopics.length ? 'Topic mastery' : 'No mastery data yet'}</h3></div><Brain/></div>{masteryTopics.slice(0, 6).map((topic) => <div className="topic-row" key={topic.id}><span><strong>{topic.title}</strong><small>{Math.round(Number(topic.mastery) * 100)}% · {topic.attempts} attempts</small></span><i><b style={{width:`${Math.max(0,Math.min(100,Number(topic.mastery)*100))}%`}}/></i></div>)}{!masteryTopics.length && <p>Quiz or review flashcards to start building your topic history.</p>}</div><div className="glass-card reflection"><Sparkles/><span className="eyebrow">Next useful step</span><h3>{data?.dueFlashcards ? `${data.dueFlashcards} flashcards are ready to revisit.` : 'Keep your recall loop moving.'}</h3><p>{data?.quizzes.total ? `${data.quizzes.accuracy}% quiz accuracy across ${data.quizzes.total} questions.` : 'Complete a quiz or flashcard review to help StudyNous adapt the next session.'}</p></div><button className="start-card" onClick={()=>go('setup')}><Orb compact/><span><small>Continue your plan</small><strong>Start a study session</strong></span><ArrowRight/></button></div></Page>;
}

function AccessGate({ busy, error, onSubmit }: { busy: boolean; error: string; onSubmit: (passcode: string) => void }) {
  const [passcode, setPasscode] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passcode.trim()) onSubmit(passcode.trim());
  };
  return <main className="access-screen">
    <div className="access-copy"><Pill tone="soft"><LockKeyhole size={14}/> Shared demo access</Pill><h1>Your study space,<br/><em>ready when you are.</em></h1><p>Enter the StudyNous demo passcode to open the shared hackathon workspace.</p></div>
    <form className="access-form" onSubmit={submit}>
      <label htmlFor="demo-passcode">Demo passcode</label>
      <input id="demo-passcode" type="password" autoComplete="current-password" value={passcode} onChange={(event) => setPasscode(event.target.value)} placeholder="Enter the shared passcode" autoFocus/>
      <button className="primary action-primary" type="submit" disabled={busy || !passcode.trim()}>{busy ? 'Connecting…' : 'Enter StudyNous'}<ArrowRight/></button>
      {error && <p className="access-error" role="alert">{error}</p>}
      <small>Your passcode is exchanged for a temporary session and is not saved in this browser.</small>
    </form>
  </main>;
}

function explainAccessError(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.code === 'INVALID_DEMO_PASSCODE') return 'That passcode did not match. Try again.';
    if (error.code === 'DEMO_GATE_NOT_CONFIGURED') return 'The shared passcode still needs to be configured in the secure Neon Function settings.';
    if (error.code === 'DATABASE_UNAVAILABLE') return 'The Neon database is not ready yet. Please try again shortly.';
    return error.message;
  }
  return 'StudyNous could not reach its Neon service. Check your connection and try again.';
}

export default function App() {
  const [authState, setAuthState] = useState<'checking'|'locked'|'connecting'|'ready'>(() => api.hasSession ? 'checking' : 'locked');
  const [authError, setAuthError] = useState('');
  const [appData, setAppData] = useState<AppBootstrap|null>(null);
  const refreshBootstrap = useCallback(async () => {
    const data = await api.get<AppBootstrap>('/api/bootstrap');
    setAppData(data);
    return data;
  }, []);
  useEffect(() => {
    if (!api.hasSession) return;
    let active = true;
    refreshBootstrap().then((data) => {
      if (active) { setAppData(data); setAuthState('ready'); }
    }).catch((error: unknown) => {
      if (active) { setAuthError(explainAccessError(error)); setAuthState('locked'); }
    });
    return () => { active = false; };
  }, [refreshBootstrap]);
  const enterDemo = async (passcode: string) => {
    setAuthState('connecting');
    setAuthError('');
    try {
      await api.authenticate(passcode);
      const data = await refreshBootstrap();
      setAppData(data);
      setAuthState('ready');
    } catch (error) {
      setAuthError(explainAccessError(error));
      setAuthState('locked');
    }
  };
  const [route,setRoute]=useState<Route>(()=>{const candidate=new URLSearchParams(window.location.search).get('route'); return candidate&&['home','setup','plan','session','quiz','cards','calendar','library','progress','sounds'].includes(candidate)?candidate as Route:'home'}); const [tasks,setTasks]=useState<Task[]>([]);
  useEffect(() => { if (appData) setTasks(sessionsToTasks(appData.sessions)); }, [appData]);
  const [timerSeconds,setTimerSeconds]=useState(32*60+14); const [timerRunning,setTimerRunning]=useState(false);
  type FocusSession = { id: string; studySessionId?: string | null; startedAt?: string; plannedSeconds: number; focusedSeconds: number; status: 'running' | 'paused' };
  const [focusSession, setFocusSession] = useState<FocusSession | null>(null);
  const [focusError, setFocusError] = useState('');
  const focusLoaded = useRef(false);
  const focusCompletionRequested = useRef(false);
  useEffect(() => {
    const expire = () => { setAppData(null); setFocusSession(null); setTimerRunning(false); focusLoaded.current = false; setAuthError('Your demo session expired. Enter the passcode again.'); setAuthState('locked'); };
    window.addEventListener('studynous:session-expired', expire);
    return () => window.removeEventListener('studynous:session-expired', expire);
  }, []);
  useEffect(() => {
    if (authState !== 'ready' || focusLoaded.current) return;
    focusLoaded.current = true;
    api.get<{ focusSession: FocusSession | null }>('/api/focus-sessions/active').then(({ focusSession: active }) => {
      if (!active) return;
      setFocusSession(active);
      focusCompletionRequested.current = false;
      const runningElapsed = active.status === 'running' && active.startedAt ? Math.max(0, Math.floor((Date.now() - new Date(active.startedAt).getTime()) / 1000)) : 0;
      const remaining = Math.max(0, active.plannedSeconds - active.focusedSeconds - runningElapsed);
      setTimerSeconds(remaining);
      setTimerRunning(active.status === 'running');
    }).catch((cause: unknown) => setFocusError(explainAccessError(cause)));
  }, [authState]);
  useEffect(()=>{if(!timerRunning)return;const interval=window.setInterval(()=>setTimerSeconds(remaining=>Math.max(0,remaining-1)),1000);return()=>window.clearInterval(interval)},[timerRunning]);
  useEffect(() => {
    if (timerSeconds !== 0 || !focusSession || !timerRunning || focusCompletionRequested.current) return;
    focusCompletionRequested.current = true;
    setTimerRunning(false);
    api.patch(`/api/focus-sessions/${focusSession.id}`, { status: 'completed', focusedSeconds: focusSession.plannedSeconds })
      .then(() => { setFocusSession(null); return refreshBootstrap(); })
      .catch((cause: unknown) => setFocusError(explainAccessError(cause)));
  }, [timerSeconds, focusSession, timerRunning, refreshBootstrap]);
  const toggleTimer=useCallback(async()=>{
    if (timerSeconds <= 0 && !focusSession) return;
    setFocusError('');
    try {
      if (!focusSession) {
        const nextTask = tasks.find((task) => task.status === 'in_progress') ?? tasks.find((task) => task.status === 'planned');
        const result = await api.post<{ focusSession: FocusSession }>('/api/focus-sessions', { studySessionId: nextTask?.id, plannedSeconds: 32 * 60 + 14 });
        setFocusSession(result.focusSession); focusCompletionRequested.current = false; setTimerSeconds(result.focusSession.plannedSeconds); setTimerRunning(true); await refreshBootstrap();
      } else if (timerRunning) {
        const elapsed = Math.max(focusSession.focusedSeconds, focusSession.plannedSeconds - timerSeconds);
        await api.patch(`/api/focus-sessions/${focusSession.id}`, { status: 'paused', focusedSeconds: elapsed });
        setFocusSession({ ...focusSession, focusedSeconds: elapsed, status: 'paused' }); setTimerRunning(false);
      } else {
        await api.patch(`/api/focus-sessions/${focusSession.id}`, { status: 'running', focusedSeconds: focusSession.focusedSeconds });
        setFocusSession({ ...focusSession, status: 'running' }); setTimerRunning(true);
      }
    } catch (cause) { setFocusError(explainAccessError(cause)); }
  },[focusSession,timerRunning,timerSeconds,tasks,refreshBootstrap]);
  const resetTimer=useCallback(async()=>{
    setFocusError('');
    setTimerRunning(false);
    if (focusSession) {
      const elapsed = Math.max(focusSession.focusedSeconds, focusSession.plannedSeconds - timerSeconds);
      try { await api.patch(`/api/focus-sessions/${focusSession.id}`, { status: 'abandoned', focusedSeconds: elapsed }); }
      catch (cause) { setFocusError(explainAccessError(cause)); setTimerRunning(focusSession.status === 'running'); return; }
      await refreshBootstrap().catch((cause: unknown) => setFocusError(explainAccessError(cause)));
    }
    setFocusSession(null); focusCompletionRequested.current = false; setTimerSeconds(32*60+14);
  },[focusSession,timerSeconds,refreshBootstrap]);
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
  const go=useCallback((r:Route)=>setRoute(r),[]);
  if (authState !== 'ready' || !appData) return <div className="app route-access"><div className="ambient ambient-a"/><div className="ambient ambient-b"/><header className="topbar access-topbar"><Logo/><span className="access-top-label">StudyNous · Hackathon demo</span></header><AccessGate busy={authState==='connecting'||authState==='checking'} error={authError} onSubmit={enterDemo}/></div>;
  const screen=useMemo(()=>{switch(route){case'home':return <HomeScreen go={go} bootstrap={appData!} tasks={tasks}/>;case'setup':return <SetupScreen go={go} onCreated={refreshBootstrap}/>;case'plan':return <PlanBoardScreen go={go} tasks={tasks}/>;case'session':return <StudyCentralScreen go={go} bootstrap={appData!} tasks={tasks} setTasks={setTasks} refresh={refreshBootstrap} focusError={focusError} soundName={focusSoundOptions[soundActive].name} timerSeconds={timerSeconds} timerRunning={timerRunning} onToggleTimer={toggleTimer} onResetTimer={resetTimer}/>;case'quiz':return <QuizWorkspaceScreen go={go} bootstrap={appData!} refresh={refreshBootstrap}/>;case'cards':return <CardsWorkspaceScreen go={go} bootstrap={appData!} refresh={refreshBootstrap}/>;case'calendar':return <CalendarScreen bootstrap={appData!} go={go} onCreated={refreshBootstrap}/>;case'library':return <LibraryScreen go={go} bootstrap={appData!} refresh={refreshBootstrap}/>;case'progress':return <ProgressScreen go={go} refresh={refreshBootstrap}/>;case'sounds':return <SoundScreen go={go} {...soundProps}/>}},[route,tasks,appData,go,refreshBootstrap,focusError,soundProps,soundActive,timerSeconds,timerRunning,toggleTimer,resetTimer]);
  return <div className={`app route-${route}`}><div className="ambient ambient-a"/><div className="ambient ambient-b"/><Topbar go={go}/><AnimatePresence mode="wait">{<div className="route-view" key={route}>{screen}</div>}</AnimatePresence><Dock route={route} go={go}/></div>;
}
