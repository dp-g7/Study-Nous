import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, CirclePause, Clock3, Cloud, FileText, Flame,
  Headphones, Home, Library, ListChecks, MessageCircle, MoreHorizontal, Music2,
  Pause, Play, Plus, RotateCcw, Search, Send, Settings2, Sparkles, Target,
  TimerReset, Upload, Volume2, WandSparkles, X, Zap
} from 'lucide-react';

type Route = 'home' | 'setup' | 'plan' | 'session' | 'quiz' | 'cards' | 'calendar' | 'library' | 'progress' | 'sounds';
type Material = { name: string; type: string; size: string };
type Task = { id: number; title: string; detail: string; minutes: number; done: boolean; accent: string };

const initialTasks: Task[] = [
  { id: 1, title: 'Build the foundation', detail: 'Review cell structure and mark the three systems that interact.', minutes: 16, done: false, accent: '#39b9df' },
  { id: 2, title: 'Recall without notes', detail: 'Explain each system aloud, then check only what you missed.', minutes: 14, done: false, accent: '#6ccdea' },
  { id: 3, title: 'Test your understanding', detail: 'Complete the guided 5-question checkpoint.', minutes: 12, done: false, accent: '#77b9d8' },
  { id: 4, title: 'Lock it in', detail: 'Review six high-value flashcards and save weak points.', minutes: 8, done: false, accent: '#b8e8f5' },
];

const quizQuestions = [
  { q: 'Which organelle is mainly responsible for producing ATP?', options: ['Nucleus', 'Mitochondrion', 'Ribosome', 'Golgi apparatus'], answer: 1, hint: 'Think of the cell’s energy conversion system.' },
  { q: 'Why is the cell membrane described as selectively permeable?', options: ['It blocks everything', 'It controls what enters and leaves', 'It creates proteins', 'It stores DNA'], answer: 1, hint: 'Focus on regulation rather than complete separation.' },
  { q: 'What is the strongest link between ribosomes and the rough ER?', options: ['Both store water', 'Both produce ATP', 'They cooperate in protein production', 'They digest waste'], answer: 2, hint: 'One builds; the other helps process and transport.' },
];

const cards = [
  ['Mitochondrion', 'Converts chemical energy from nutrients into ATP the cell can use.'],
  ['Selective permeability', 'The membrane allows some substances through while restricting others.'],
  ['Ribosome → Rough ER', 'Ribosomes assemble proteins; the rough ER folds and transports many of them.'],
  ['Active recall', 'Retrieving an idea from memory before checking the answer strengthens retention.'],
];

const calendarItems = [
  { day: 17, subject: 'Biology', title: 'Cell systems review', tone: 'aqua' },
  { day: 19, subject: 'History', title: 'Essay outline', tone: 'blue' },
  { day: 22, subject: 'Mathematics', title: 'Functions exam', tone: 'peach' },
  { day: 24, subject: 'Biology', title: 'Spaced recall', tone: 'mint' },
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

function Pill({ children, tone = '' }: { children: React.ReactNode; tone?: string }) { return <span className={`pill ${tone}`}>{children}</span>; }

type CollageVariant = 'home' | 'upload';

const collageAssets: Record<CollageVariant, { file: string; className: string }[]> = {
  home: [
    { file: '01_open-study-notebook.webp', className: 'collage-home-notebook' },
    { file: '04_brain-study-page.webp', className: 'collage-home-brain' },
  ],
  upload: [
    { file: '05_physics-note-sheet.webp', className: 'collage-upload-pages' },
    { file: '08_scan-notes-phone.webp', className: 'collage-upload-phone' },
    { file: '09_key-points-note-sheet.webp', className: 'collage-upload-key-points' },
    { file: '10_notes-research-todo-tabs.webp', className: 'collage-upload-tabs' },
  ],
};

function CollageLayer({ variant }: { variant: CollageVariant }) {
  return <div className={`collage-layer collage-layer--${variant}`} aria-hidden="true">
    {collageAssets[variant].map(asset => <img key={asset.file} className={`collage-piece ${asset.className}`} src={`/collage-web/${asset.file}`} alt="" />)}
  </div>;
}

function Page({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return <motion.main variants={reduce ? undefined : pageVariants} initial="enter" animate="center" exit="exit" transition={{ duration: .48, ease: [0.16, 1, 0.3, 1] }} className="page">{children}</motion.main>;
}

function Dock({ route, go }: { route: Route; go: (r: Route) => void }) {
  const items: [Route, string, React.ReactNode][] = [
    ['home', 'Home', <Home size={20}/>], ['calendar', 'Plan', <CalendarDays size={20}/>],
    ['setup', 'Study', <Sparkles size={21}/>], ['library', 'Library', <Library size={20}/>], ['progress', 'Progress', <Zap size={20}/>],
  ];
  return <nav className="dock" aria-label="Main navigation">{items.map(([r, label, icon], i) =>
    <button key={r} aria-label={label} aria-current={route === r ? 'page' : undefined} onClick={() => go(r)} className={`${route === r ? 'active' : ''} ${i === 2 ? 'dock-primary' : ''}`}>
      {route === r && <motion.span layoutId="dock-active" className="dock-active" transition={{ type: 'spring', stiffness: 390, damping: 32 }} />}
      <span className="dock-icon">{icon}</span><span className="dock-label">{label}</span>
    </button>)}</nav>;
}

function Topbar({ go }: { go: (r: Route) => void }) {
  return <header className="topbar"><Logo/><div className="top-actions"><IconButton label="Search"><Search size={19}/></IconButton><IconButton label="Settings"><Settings2 size={19}/></IconButton><button className="avatar" onClick={() => go('progress')} aria-label="Open progress">D</button></div></header>;
}

function HomeScreen({ go }: { go: (r: Route) => void }) {
  const userName = localStorage.getItem('studynous:userName')
    || localStorage.getItem('userName')
    || 'Dionysis';

  return <Page>
    <CollageLayer variant="home" />
    <section className="home-intro"><div><Pill tone="soft"><Sparkles size={14}/> Thursday, 17 September</Pill><h1>Hey, <em>{userName}</em></h1></div><Orb /></section>
    <section className="home-grid">
      <motion.button className="hero-card span-7" whileHover={{ y: -4 }} onClick={() => go('setup')}>
        <div className="hero-copy"><span className="eyebrow"><WandSparkles size={15}/> Next best action</span><h2>Start a focused<br/>study session</h2><p>Upload what you’re learning. StudyNous shapes the rest.</p><span className="cta">Build my session <ArrowRight size={18}/></span></div>
        <div className="hero-visual"><Orb compact/><img className="collage-piece collage-home-pen" src="/collage-web/02_goal-ideas-pen.webp" alt="" aria-hidden="true"/><div className="orbit-label label-one">50 min</div><div className="orbit-label label-two">Guided</div><div className="orbit-label label-three">Your notes</div></div>
      </motion.button>
      <div className="glass-card span-5 focus-card"><img className="collage-piece collage-home-progress" src="/collage-web/03_progress-graph-note.webp" alt="" aria-hidden="true"/><div className="card-head"><div><span className="eyebrow">Today</span><h3>Your focus rhythm</h3></div><Pill tone="success"><Flame size={14}/> 6 day streak</Pill></div><div className="rhythm-bars">{[42,68,55,81,76,92,64].map((h,i)=><div key={i} className={i===5?'today':''}><motion.span initial={{height:0}} animate={{height:`${h}%`}} transition={{delay:.1+i*.05,duration:.7,ease:[.16,1,.3,1]}}/><small>{['F','S','S','M','T','W','T'][i]}</small></div>)}</div><div className="focus-total"><strong>3h 42m</strong><span>deep focus this week</span></div></div>
      <div className="quick-actions span-8">
        <button className="tool-card" onClick={() => go('calendar')}><CalendarDays/><span><small>Up next</small><strong>Biology review</strong><em>Today · 18:30</em></span><ChevronRight/></button>
        <button className="tool-card" onClick={() => go('cards')}><RotateCcw/><span><small>Keep fresh</small><strong>12 flashcards</strong><em>4 need attention</em></span><ChevronRight/></button>
        <button className="tool-card" onClick={() => go('quiz')}><Target/><span><small>Quick check</small><strong>5-minute quiz</strong><em>Cell systems</em></span><ChevronRight/></button>
      </div>
      <div className="glass-card span-8 quote-card"><div className="quote-orbit"><span/><span/><span/></div><div><span className="eyebrow">StudyNous principle</span><h3>We won’t think instead of you.<br/><em>We’ll help you think better.</em></h3><p>Hints before answers. Recall before rereading. Understanding before completion.</p></div></div>
      <button className="sound-card span-4" onClick={() => go('sounds')}><div className="sound-wave">{Array.from({length:18},(_,i)=><i key={i} style={{height:`${18+((i*17)%35)}%`}}/>)}</div><span className="eyebrow"><Headphones size={15}/> Focus sound</span><h3>Soft blue noise</h3><p>Resume your last soundscape</p><span className="round-play"><Play size={18} fill="currentColor"/></span></button>
    </section>
  </Page>;
}

function SetupScreen({ go, setMaterials }: { go: (r: Route) => void; setMaterials: (m: Material[]) => void }) {
  const [step, setStep] = useState(0); const [files, setFiles] = useState<Material[]>([]); const [minutes, setMinutes] = useState(50); const [goal, setGoal] = useState('Understand the topic');
  const acceptFiles = (list: FileList | null) => { if (!list) return; setFiles(v => [...v, ...Array.from(list).map(f => ({name:f.name,type:f.name.split('.').pop()?.toUpperCase()||'FILE',size:`${Math.max(.1,f.size/1024/1024).toFixed(1)} MB`}))]); };
  return <Page><CollageLayer variant="upload" /><div className="subnav"><button className="back" onClick={() => step ? setStep(step-1) : go('home')}><ArrowLeft/>Back</button><div className="stepper">{[0,1,2].map(i=><span key={i} className={i<=step?'active':''}/>)}</div><span className="step-label">{step+1} of 3</span></div>
    <div className="setup-shell"><AnimatePresence mode="wait">
      {step===0 && <motion.section key="materials" {...slideIn} className="setup-panel"><Pill tone="soft"><Upload size={14}/> Study material</Pill><h1>What are we<br/><em>working with?</em></h1><p>Add notes, exercises, screenshots or theory. Everything stays inside this session.</p><label className="upload-zone"><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt" onChange={e=>acceptFiles(e.target.files)}/><span className="upload-orb"><Upload/></span><strong>Drop your material here</strong><span>or choose files · PDF, images, docs</span></label>
      <div className="file-list">{files.map((f,i)=><motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} key={f.name+i}><span className="file-icon"><FileText/></span><span><strong>{f.name}</strong><small>{f.type} · {f.size}</small></span><IconButton label={`Remove ${f.name}`} onClick={()=>setFiles(files.filter((_,x)=>x!==i))}><X size={17}/></IconButton></motion.div>)}</div>
      {!files.length&&<button className="sample-link" onClick={()=>setFiles([{name:'Biology — Cell Systems.pdf',type:'PDF',size:'2.4 MB'},{name:'Class notes.jpg',type:'JPG',size:'1.1 MB'}])}>Use polished demo material</button>}
      <button className="primary wide" disabled={!files.length} onClick={()=>setStep(1)}>Continue <ArrowRight/></button></motion.section>}
      {step===1 && <motion.section key="time" {...slideIn} className="setup-panel"><Pill tone="soft"><Clock3 size={14}/> Available time</Pill><h1>How much space<br/><em>do you have?</em></h1><p>We’ll fit the plan to your time—without cramming or padding it.</p><div className="time-display"><motion.strong key={minutes} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>{minutes}</motion.strong><span>minutes</span></div><input className="range" type="range" min="20" max="120" step="5" value={minutes} onChange={e=>setMinutes(+e.target.value)}/><div className="range-labels"><span>20m</span><span>2h</span></div><div className="choice-grid">{['Understand the topic','Prepare for an exam','Finish exercises','Review weak points'].map(x=><button className={goal===x?'selected':''} onClick={()=>setGoal(x)} key={x}>{goal===x?<CheckCircle2/>:<span className="choice-dot"/>}{x}</button>)}</div><button className="primary wide" onClick={()=>setStep(2)}>Shape my session <ArrowRight/></button></motion.section>}
      {step===2 && <motion.section key="ready" {...slideIn} className="setup-panel ready-panel"><Orb/><Pill tone="soft"><Sparkles size={14}/> Ready to think</Pill><h1>Your inputs are<br/><em>clear.</em></h1><p>StudyNous will now map the material, prioritize what matters, and create a {minutes}-minute path for “{goal.toLowerCase()}”.</p><div className="summary-strip"><span><FileText/><b>{files.length}</b><small>materials</small></span><span><Clock3/><b>{minutes}m</b><small>available</small></span><span><Target/><b>1</b><small>clear goal</small></span></div><button className="primary wide glow" onClick={()=>{setMaterials(files);go('plan')}}>Generate my plan <WandSparkles/></button><small className="privacy-note">Processed for this session only · you stay in control</small></motion.section>}
    </AnimatePresence></div></Page>;
}
const slideIn = { initial:{opacity:0,x:22,filter:'blur(6px)'}, animate:{opacity:1,x:0,filter:'blur(0px)'}, exit:{opacity:0,x:-18,filter:'blur(4px)'}, transition:{duration:.42,ease:[.16,1,.3,1] as const} };

function PlanScreen({ go, tasks }: { go:(r:Route)=>void; tasks:Task[] }) {
  return <Page><div className="subnav"><button className="back" onClick={()=>go('setup')}><ArrowLeft/>Adjust</button><Pill tone="success"><Check size={14}/> Plan ready</Pill><span/></div><div className="plan-layout"><section className="plan-intro"><Orb compact/><Pill tone="soft"><Sparkles size={14}/> Built from your material</Pill><h1>Here’s your clearest<br/><em>way through.</em></h1><p>The order alternates understanding and retrieval, then finishes with the weakest concepts.</p><div className="plan-metrics"><div><strong>50</strong><span>minutes</span></div><div><strong>4</strong><span>focus blocks</span></div><div><strong>1</strong><span>guided break</span></div></div><button className="primary" onClick={()=>go('session')}><Play fill="currentColor"/> Start session</button></section><section className="timeline">{tasks.map((t,i)=><motion.div className="timeline-row" key={t.id} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:.14+i*.08,ease:[.16,1,.3,1]}}><div className="timeline-line"><span style={{background:t.accent}}>{i+1}</span>{i<tasks.length-1&&<i/>}</div><div className="glass-card timeline-card"><div><small>{t.minutes} min · {i===2?'checkpoint':'focus block'}</small><h3>{t.title}</h3><p>{t.detail}</p></div>{i===2?<Target/>:<BookOpen/>}</div></motion.div>)}</section></div></Page>
}

function SessionScreen({ go, tasks, setTasks }: { go:(r:Route)=>void;tasks:Task[];setTasks:React.Dispatch<React.SetStateAction<Task[]>> }) {
  const [seconds,setSeconds]=useState(16*60); const [running,setRunning]=useState(false); const [tab,setTab]=useState<'plan'|'coach'>('plan'); const [breakOpen,setBreakOpen]=useState(false); const [message,setMessage]=useState(''); const [chat,setChat]=useState([{who:'ai',text:'I’m here when you get stuck. I’ll start with a hint so the thinking stays yours.'}]);
  useEffect(()=>{if(!running)return;const id=setInterval(()=>setSeconds(s=>Math.max(0,s-1)),1000);return()=>clearInterval(id)},[running]);
  const current=tasks.find(t=>!t.done)??tasks[tasks.length-1]; const mm=String(Math.floor(seconds/60)).padStart(2,'0'),ss=String(seconds%60).padStart(2,'0');
  const send=()=>{if(!message.trim())return;setChat(c=>[...c,{who:'me',text:message},{who:'ai',text:'Start by naming what the cell needs to achieve here. Which structure has a job that matches that need?'}]);setMessage('')};
  return <Page><div className="session-top"><button className="back" onClick={()=>go('home')}><X/>End</button><span className="session-status"><i/> Session in progress</span><button className="ghost" onClick={()=>setBreakOpen(true)}><CirclePause/> Take a break</button></div><div className="session-layout"><aside className="session-rail"><div className="timer-orbit"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><motion.circle cx="60" cy="60" r="52" animate={{strokeDashoffset:327*(1-seconds/(16*60))}}/></svg><div><strong>{mm}:{ss}</strong><span>focus block</span></div></div><button className="timer-toggle" onClick={()=>setRunning(!running)}>{running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{running?'Pause':'Begin focus'}</button><div className="sound-mini"><div><Volume2/><span><strong>Soft blue</strong><small>focus sound</small></span></div><button aria-label="Toggle focus sound"><Music2/></button></div><div className="session-tabs"><button className={tab==='plan'?'active':''} onClick={()=>setTab('plan')}><ListChecks/>Plan</button><button className={tab==='coach'?'active':''} onClick={()=>setTab('coach')}><MessageCircle/>Coach</button></div></aside><section className="workspace"><AnimatePresence mode="wait">{tab==='plan'?<motion.div key="plan" {...slideIn}><span className="eyebrow">Now focusing</span><h1>{current.title}</h1><p className="lead">{current.detail}</p><div className="material-canvas"><div className="canvas-top"><span><FileText/> Biology — Cell Systems</span><MoreHorizontal/></div><div className="note-preview"><Pill tone="soft">Cell membrane</Pill><h2>A boundary that makes decisions.</h2><p>The membrane is selectively permeable: it regulates the movement of substances into and out of the cell, helping preserve a stable internal environment.</p><div className="concept-map"><span>Environment</span><i/><strong>Cell membrane</strong><i/><span>Cell interior</span></div><div className="note-callout"><Sparkles/><span><strong>Think before revealing</strong>What would happen if every substance could pass through freely?</span></div></div></div><div className="workspace-actions"><button className="secondary" onClick={()=>setTab('coach')}><MessageCircle/> I’m stuck</button><button className="primary" onClick={()=>setTasks(ts=>ts.map(x=>x.id===current.id?{...x,done:true}:x))}><Check/> Mark complete</button></div><div className="mini-tasks">{tasks.map((t,i)=><button key={t.id} className={t.done?'done':''} onClick={()=>setTasks(ts=>ts.map(x=>x.id===t.id?{...x,done:!x.done}:x))}><span>{t.done?<Check/>:i+1}</span><b>{t.title}</b><small>{t.minutes}m</small></button>)}</div></motion.div>:<motion.div key="coach" {...slideIn} className="coach"><Pill tone="soft"><Brain size={14}/> Socratic coach</Pill><h1>Let’s work it out<br/><em>together.</em></h1><div className="chat-feed">{chat.map((m,i)=><motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} key={i} className={m.who}>{m.text}</motion.div>)}</div><div className="prompt-chips"><button onClick={()=>setMessage('Give me a first hint')}>Give me a first hint</button><button onClick={()=>setMessage('Check my reasoning')}>Check my reasoning</button><button onClick={()=>setMessage('Explain it differently')}>Explain it differently</button></div><div className="chat-box"><textarea aria-label="Message your StudyNous coach" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Show me where your thinking got stuck…" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button aria-label="Send" onClick={send}><Send/></button></div><p className="coach-rule"><Sparkles/> Guidance first. Direct answers only after you’ve tried.</p></motion.div>}</AnimatePresence></section><aside className="session-tools"><span className="eyebrow">Session tools</span><button onClick={()=>go('quiz')}><span className="tool-icon peach"><Target/></span><span><strong>Quick quiz</strong><small>Test this material</small></span><ArrowRight/></button><button onClick={()=>go('cards')}><span className="tool-icon aqua"><RotateCcw/></span><span><strong>Flashcards</strong><small>Recall key ideas</small></span><ArrowRight/></button><div className="progress-ring"><strong>{Math.round(tasks.filter(t=>t.done).length/tasks.length*100)}%</strong><span>session progress</span></div></aside></div>
    <AnimatePresence>{breakOpen&&<BreakModal close={()=>setBreakOpen(false)}/>}</AnimatePresence></Page>;
}

function BreakModal({close}:{close:()=>void}) { const [mins,setMins]=useState(5);return <motion.div className="modal-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><motion.div className="break-modal" initial={{opacity:0,scale:.9,y:24}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:.94,y:12}} transition={{type:'spring',stiffness:280,damping:30}}><div className="break-sky"><Cloud/><span/><span/></div><Pill tone="soft">A deliberate pause</Pill><h2>Let your mind<br/><em>breathe.</em></h2><p>A short break protects the quality of your next focus block.</p><div className="break-options">{[5,7,10].map(x=><button className={mins===x?'selected':''} onClick={()=>setMins(x)} key={x}><strong>{x}</strong><span>min</span></button>)}</div><button className="primary wide" onClick={close}>Start {mins}-minute break <TimerReset/></button><button className="text-button" onClick={close}>Not now</button></motion.div></motion.div> }

function QuizScreen({go}:{go:(r:Route)=>void}) { const [index,setIndex]=useState(0);const [selected,setSelected]=useState<number|null>(null);const [score,setScore]=useState(0);const [finished,setFinished]=useState(false);const q=quizQuestions[index];const choose=(i:number)=>{if(selected!==null)return;setSelected(i);if(i===q.answer)setScore(s=>s+1)}; const next=()=>{if(index===quizQuestions.length-1)setFinished(true);else{setIndex(i=>i+1);setSelected(null)}};return <Page><div className="subnav"><button className="back" onClick={()=>go('session')}><ArrowLeft/>Session</button><div className="stepper">{quizQuestions.map((_,i)=><span key={i} className={i<=index?'active':''}/>)}</div><span className="step-label">{index+1}/{quizQuestions.length}</span></div><div className="quiz-shell">{!finished?<motion.section key={index} {...slideIn} className="quiz-card"><div className="quiz-visual"><div className="cell-visual"><span/><span/><span/><i/></div><Pill tone="soft">Understanding check</Pill></div><span className="eyebrow">Question {index+1}</span><h1>{q.q}</h1><div className="answers">{q.options.map((o,i)=><button key={o} onClick={()=>choose(i)} className={selected===null?'':i===q.answer?'correct':i===selected?'wrong':'muted'}><span>{String.fromCharCode(65+i)}</span>{o}{selected!==null&&i===q.answer&&<Check/>}</button>)}</div>{selected!==null&&<motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="feedback"><Sparkles/><span><strong>{selected===q.answer?'Exactly.':'Not quite—use the relationship.'}</strong>{selected===q.answer?'You matched the organelle to its energy role.':q.hint}</span></motion.div>}<button className="primary wide" disabled={selected===null} onClick={next}>{index===quizQuestions.length-1?'See result':'Next question'}<ArrowRight/></button></motion.section>:<section className="result-card"><div className="result-orb"><Check/></div><Pill tone="success">Checkpoint complete</Pill><h1>{score}/{quizQuestions.length}<em> understood</em></h1><p>You connected the core systems. One relationship should return in your next spaced review.</p><div className="result-bars"><span><i style={{width:`${score/quizQuestions.length*100}%`}}/></span><small>Understanding strength</small></div><button className="primary wide" onClick={()=>go('session')}>Return to session <ArrowRight/></button></section>}</div></Page> }

function CardsScreen({go}:{go:(r:Route)=>void}) { const [index,setIndex]=useState(0);const [flipped,setFlipped]=useState(false);const [known,setKnown]=useState(0);const next=(yes:boolean)=>{if(yes)setKnown(x=>x+1);setFlipped(false);setTimeout(()=>setIndex(i=>(i+1)%cards.length),130)};return <Page><div className="subnav"><button className="back" onClick={()=>go('session')}><ArrowLeft/>Session</button><Pill tone="soft"><RotateCcw size={14}/> Active recall</Pill><span className="step-label">{index+1}/{cards.length}</span></div><div className="cards-shell"><div className="deck-title"><span className="eyebrow">Biology · Cell systems</span><h1>Recall it before<br/><em>you reveal it.</em></h1><p>{known} remembered this round</p></div><div className="deck-wrap">{[2,1].map(n=><div key={n} className={`deck-ghost ghost-${n}`}/>)}<motion.button className="flashcard" onClick={()=>setFlipped(!flipped)} animate={{rotateY:flipped?180:0}} transition={{type:'spring',stiffness:210,damping:24}}><div className="card-face front"><Pill tone="soft">Concept {index+1}</Pill><Brain/><h2>{cards[index][0]}</h2><span>Tap to reveal</span></div><div className="card-face back"><Pill tone="soft">In your own words</Pill><Sparkles/><p>{cards[index][1]}</p><span>Tap to hide</span></div></motion.button></div><div className="recall-actions"><button onClick={()=>next(false)}><RotateCcw/>Review again</button><button className="remember" onClick={()=>next(true)}><Check/>I remembered</button></div></div></Page> }

function CalendarScreen({go}:{go:(r:Route)=>void}) { const days=Array.from({length:35},(_,i)=>i-1); return <Page><div className="section-header"><div><Pill tone="soft"><CalendarDays size={14}/> Personal study rhythm</Pill><h1>Your plan,<br/><em>with room to live.</em></h1></div><button className="primary" onClick={()=>go('setup')}><Plus/>Add study goal</button></div><div className="calendar-layout"><section className="calendar-card"><div className="calendar-head"><div><button><ChevronLeft/></button><h2>September <em>2026</em></h2><button><ChevronRight/></button></div><Pill>Today</Pill></div><div className="weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=><span key={x}>{x}</span>)}</div><div className="month-grid">{days.map((d,i)=>{const item=calendarItems.find(x=>x.day===d);return <button key={i} className={`${d===17?'today':''} ${d<1?'outside':''}`}><span>{d>0?d:''}</span>{item&&<div className={`event ${item.tone}`}><small>{item.subject}</small><strong>{item.title}</strong></div>}</button>})}</div></section><aside className="agenda"><div className="card-head"><div><span className="eyebrow">Thursday 17</span><h3>Today’s shape</h3></div><Pill>2 items</Pill></div><div className="agenda-line"><time>18:30</time><span/><div><strong>Cell systems review</strong><small>50 min · guided session</small></div></div><div className="agenda-line"><time>20:10</time><span/><div><strong>Flashcard refresh</strong><small>12 cards · about 8 min</small></div></div><div className="revision-card"><div className="revision-orbit"><RotateCcw/></div><span className="eyebrow">Intelligent revision</span><h3>StudyNous brought this back now—not randomly.</h3><p>Your last quiz showed uncertainty around membrane transport.</p><button onClick={()=>go('cards')}>Review 4 cards <ArrowRight/></button></div></aside></div></Page> }

function LibraryScreen({go}:{go:(r:Route)=>void}) { const docs=[['Biology — Cell Systems','2 files · studied today','blue'],['History — Industrialisation','4 files · 2 days ago','aqua'],['Mathematics — Functions','3 files · 5 days ago','peach'],['Chemistry — Bonding','1 file · 1 week ago','mint']];return <Page><div className="section-header"><div><Pill tone="soft"><Library size={14}/> Your materials</Pill><h1>Everything you’ve learned,<br/><em>still connected.</em></h1></div><button className="primary" onClick={()=>go('setup')}><Plus/>New session</button></div><div className="library-toolbar"><label><Search/><input aria-label="Search library" placeholder="Search subjects, notes, sessions…"/></label><button><Settings2/>Filter</button></div><div className="library-grid">{docs.map((d,i)=><motion.button key={d[0]} className="library-card" whileHover={{y:-4}} onClick={()=>go('session')}><div className={`folder-visual ${d[2]}`}><FileText/><span/><i/></div><Pill>{i===0?'Active':'Collection'}</Pill><h3>{d[0]}</h3><p>{d[1]}</p><div><span>{[8,5,7,4][i]} concepts</span><ArrowRight/></div></motion.button>)}</div></Page> }

function SoundScreen({go}:{go:(r:Route)=>void}) {
  const sounds = [
    ['Soft blue','Balanced concentration','blue',820],['Deep brown','Calm, low distraction','brown',360],
    ['Airy white','Clean mental space','white',1800],['Library hush','Subtle, close atmosphere','aqua',560],['Distant rain','Gentle rhythmic texture','mint',1100],
  ] as const;
  const [active,setActive]=useState(0); const [playing,setPlaying]=useState(false); const [volume,setVolume]=useState(34); const audio=useRef<{ctx:AudioContext;source:AudioBufferSourceNode;gain:GainNode}|null>(null);
  const stop=()=>{try{audio.current?.source.stop();audio.current?.ctx.close()}catch{}audio.current=null;setPlaying(false)};
  const play=(index=active)=>{stop();const Ctx=window.AudioContext;const ctx=new Ctx();const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);const data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){const white=Math.random()*2-1;last=.985*last+.015*white;data[i]=sounds[index][2]==='brown'?last*3.2:white*.34}const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=sounds[index][3];const gain=ctx.createGain();gain.gain.value=volume/100*.38;source.connect(filter).connect(gain).connect(ctx.destination);source.start();audio.current={ctx,source,gain};setPlaying(true)};
  useEffect(()=>{if(audio.current)audio.current.gain.gain.value=volume/100*.38},[volume]);useEffect(()=>()=>stop(),[]);
  return <Page><div className="subnav"><button className="back" onClick={()=>go('home')}><ArrowLeft/>Home</button><Pill tone="soft"><Headphones size={14}/> Focus sound library</Pill><span/></div><div className="sound-layout"><section className="sound-stage"><div className={`sound-sphere sound-sphere-${sounds[active][2]}`}><div/><span/><i/></div><span className="eyebrow">Now selected</span><h1>{sounds[active][0]}</h1><p>{sounds[active][1]}. A filtered sound layer designed to sit behind your attention, not compete with it.</p><button className="sound-main" onClick={()=>playing?stop():play()}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{playing?'Pause sound':'Play sound'}</button><label className="volume-control"><Volume2/><input aria-label="Sound volume" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(+e.target.value)}/><span>{volume}%</span></label></section><section className="sound-list"><div className="card-head"><div><span className="eyebrow">Five quiet textures</span><h3>Choose your atmosphere</h3></div><Pill>Locally generated</Pill></div>{sounds.map((s,i)=><button key={s[0]} className={active===i?'active':''} onClick={()=>{setActive(i);if(playing)setTimeout(()=>play(i),0)}}><span className={`sound-dot ${s[2]}`}><Music2/></span><span><strong>{s[0]}</strong><small>{s[1]}</small></span><div className="tiny-wave">{[2,5,8,4,7,3].map((x,n)=><i key={n} style={{height:8+x*2}}/>)}</div>{active===i&&<Check/>}</button>)}</section></div></Page>
}

function ProgressScreen({go}:{go:(r:Route)=>void}) { return <Page><div className="profile-hero"><div className="profile-orb">D<span/></div><div><Pill tone="success"><Flame size={14}/> 6 day rhythm</Pill><h1>Your effort is becoming<br/><em>a system.</em></h1><p>Not a scorecard—just evidence that your study habits are getting clearer.</p></div></div><div className="progress-grid"><div className="glass-card stat-large"><span className="eyebrow">Deep focus · September</span><strong>14h <em>26m</em></strong><div className="monthly-bars">{[28,42,31,58,45,63,69,56,72,84,64,92].map((x,i)=><span key={i}><motion.i initial={{height:0}} animate={{height:`${x}%`}} transition={{delay:i*.04,duration:.65}}/></span>)}</div><p><Zap/> 18% more consistent than last month</p></div><div className="glass-card understanding"><div className="card-head"><div><span className="eyebrow">Understanding</span><h3>Topics strengthening</h3></div><Brain/></div>{[['Cell systems',88],['Industrialisation',72],['Functions',64]].map(([x,n])=><div className="topic-row" key={x}><span><strong>{x}</strong><small>{n}% secure</small></span><i><b style={{width:`${n}%`}}/></i></div>)}</div><div className="glass-card reflection"><Sparkles/><span className="eyebrow">Your pattern</span><h3>You retain more when you quiz before reviewing flashcards.</h3><p>StudyNous will keep that order in future sessions.</p></div><button className="start-card" onClick={()=>go('setup')}><Orb compact/><span><small>Keep the rhythm</small><strong>Start today’s session</strong></span><ArrowRight/></button></div></Page> }

export default function App() {
  const [route,setRoute]=useState<Route>('home'); const [materials,setMaterials]=useState<Material[]>([]); const [tasks,setTasks]=useState(initialTasks);
  const go=(r:Route)=>{setRoute(r);window.scrollTo({top:0,behavior:'smooth'})};
  const screen=useMemo(()=>{switch(route){case'home':return <HomeScreen go={go}/>;case'setup':return <SetupScreen go={go} setMaterials={setMaterials}/>;case'plan':return <PlanScreen go={go} tasks={tasks}/>;case'session':return <SessionScreen go={go} tasks={tasks} setTasks={setTasks}/>;case'quiz':return <QuizScreen go={go}/>;case'cards':return <CardsScreen go={go}/>;case'calendar':return <CalendarScreen go={go}/>;case'library':return <LibraryScreen go={go}/>;case'progress':return <ProgressScreen go={go}/>;case'sounds':return <SoundScreen go={go}/>}},[route,tasks,materials]);
  return <div className="app"><div className="ambient ambient-a"/><div className="ambient ambient-b"/><Topbar go={go}/><AnimatePresence mode="wait">{<div key={route}>{screen}</div>}</AnimatePresence><Dock route={route} go={go}/></div>;
}
