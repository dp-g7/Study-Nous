// Development design fixture: renders the real screen without creating a study session.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '../src/styles.css';
import { StudyBreakExperience, type StudyBreakState } from '../src/study-break-screen';

const params = new URLSearchParams(location.search);
const stage = params.get('stage');
const source = params.get('source') === 'automatic' ? 'automatic' : 'manual';

function Preview() {
  const [value, setValue] = useState<StudyBreakState>({ source, stage: stage === 'confirm' || stage === 'resting' ? stage : 'prompt', sessionKey: 'design-review', resumeAfter: true, endsAt: stage === 'confirm' || stage === 'resting' ? Date.now() + 5 * 60_000 : undefined });
  const [count, setCount] = useState(Number(params.get('count') ?? '0'));
  const [returned, setReturned] = useState(false);
  useEffect(() => {
    const video = document.querySelector<HTMLVideoElement>('.study-break-video');
    if (!video) return;
    const loaded = () => {
      if (params.has('frame')) { video.currentTime = Number(params.get('frame')); video.pause(); }
      document.body.dataset.videoDimensions = `${video.videoWidth}x${video.videoHeight}`;
      document.body.dataset.videoDuration = String(video.duration);
      document.body.dataset.videoSource = video.currentSrc;
      document.body.dataset.videoLoop = String(video.loop);
    };
    video.addEventListener('loadedmetadata', loaded);
    if (video.readyState >= 1) loaded();
    return () => video.removeEventListener('loadedmetadata', loaded);
  }, []);
  return <>
    <div className="app route-session" aria-hidden="true"><nav className="dock"><button type="button">Home</button><button type="button">Study Central</button></nav></div>
    <output hidden id="break-preview-state" data-stage={value.stage} data-manual-count={count} data-returned={returned}/>
    {!returned && <StudyBreakExperience value={value} manualCount={count} error="" onStartManual={async (minutes) => { setCount(c => c + 1); setValue(v => ({ ...v, stage: 'resting', endsAt: Date.now() + minutes * 60_000 })); }} onStartAutomatic={() => setValue(v => ({ ...v, stage: 'resting', endsAt: Date.now() + 5 * 60_000 }))} onContinueAutomatic={() => setReturned(true)} onRequestEnd={() => setValue(v => ({ ...v, stage: 'confirm' }))} onConfirmReturn={async () => setReturned(true)} onKeepResting={() => value.stage === 'confirm' ? setValue(v => ({ ...v, stage: 'resting' })) : setReturned(true)}/>}
  </>;
}

createRoot(document.getElementById('root')!).render(<Preview/>);
