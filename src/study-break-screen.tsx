import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, CirclePause, TimerReset, X } from 'lucide-react';
import { remainingBreakSeconds } from './break-timer';
import './study-break-screen.css';

export type StudyBreakState = {
  source: 'manual' | 'automatic';
  stage: 'prompt' | 'resting' | 'confirm';
  sessionKey: string;
  resumeAfter: boolean;
  manualLimit?: number;
  endsAt?: number;
};

type StudyBreakExperienceProps = {
  value: StudyBreakState;
  manualCount: number;
  manualLimit: number;
  error: string;
  onStartManual: (minutes: number) => Promise<void>;
  onStartAutomatic: () => void;
  onContinueAutomatic: () => void;
  onRequestEnd: () => void;
  onConfirmReturn: () => Promise<void>;
  onKeepResting: () => void;
};

export function StudyBreakExperience({ value, manualCount, manualLimit, error, onStartManual, onStartAutomatic, onContinueAutomatic, onRequestEnd, onConfirmReturn, onKeepResting }: StudyBreakExperienceProps) {
  const [minutes, setMinutes] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(() => value.endsAt ? remainingBreakSeconds(value.endsAt) : 0);
  const [busy, setBusy] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = useReducedMotion();
  const interactionRef = useRef({ value, busy, onRequestEnd, onContinueAutomatic, onKeepResting });
  interactionRef.current = { value, busy, onRequestEnd, onContinueAutomatic, onKeepResting };

  useEffect(() => {
    const priorFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = priorOverflow;
      priorFocus?.focus();
    };
  }, []);

  useEffect(() => {
    screenRef.current?.focus();
  }, [value.stage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = interactionRef.current;
      if (event.key === 'Escape' && !current.busy) {
        event.preventDefault();
        if (current.value.stage === 'resting') current.onRequestEnd();
        else if (current.value.stage === 'prompt' && current.value.source === 'automatic') current.onContinueAutomatic();
        else current.onKeepResting();
      }
      if (event.key !== 'Tab') return;
      const controls = screenRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
      if (!controls?.length) { event.preventDefault(); return; }
      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === screenRef.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (active === last || active === screenRef.current)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (reducedMotion) videoRef.current?.pause();
    else void videoRef.current?.play().catch(() => undefined);
  }, [reducedMotion]);

  useEffect(() => {
    if (!value.endsAt) return;
    const tick = () => setSecondsLeft(remainingBreakSeconds(value.endsAt!));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [value.endsAt]);

  const startManual = async () => {
    if (busy || manualCount >= manualLimit) return;
    setBusy(true);
    try { await onStartManual(minutes); }
    catch { /* The controller keeps the screen open and supplies the error. */ }
    finally { setBusy(false); }
  };
  const confirmReturn = async () => {
    if (busy) return;
    setBusy(true);
    try { await onConfirmReturn(); }
    finally { setBusy(false); }
  };
  const remaining = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
  const confirming = value.stage === 'confirm';

  return createPortal(
    <motion.div ref={screenRef} tabIndex={-1} className={`study-break-screen stage-${value.stage}`} role="dialog" aria-modal="true" aria-labelledby="study-break-title" aria-describedby="study-break-message" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : .35 }}>
      <video ref={videoRef} className="study-break-video" src="/rest-recharges-loop-9x16.mp4" autoPlay={!reducedMotion} loop muted playsInline preload="auto" aria-hidden="true" />
      <div className="study-break-shade" aria-hidden="true" />

      <header className="study-break-topline">
        <span className="study-break-source"><CirclePause aria-hidden="true"/>{value.source === 'automatic' ? '35-minute focus reminder' : 'Your study break'}</span>
        <div className="study-break-top-actions">
          <span className="study-break-session-count">{value.stage === 'prompt' ? value.source === 'automatic' ? 'Automatic break' : `Breaks ${manualCount}/${manualLimit}` : 'Study timer paused'}</span>
          {value.stage === 'prompt' && value.source === 'manual' && <button type="button" className="study-break-dismiss" aria-label="Not now, return to studying" disabled={busy} onClick={onKeepResting}><X aria-hidden="true"/></button>}
        </div>
      </header>

      {value.stage !== 'prompt' && <section className={`study-break-countdown ${secondsLeft ? 'is-running' : 'is-complete'}`} aria-label="Break countdown">
        <span className="study-break-countdown-status" role="status"><i aria-hidden="true"/>{secondsLeft ? 'Break started' : 'Break complete'}</span>
        <strong className="study-break-clock" role="timer" aria-label={`${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds remaining`}>{remaining}</strong>
        <span className="study-break-countdown-caption">{secondsLeft ? 'remaining in your break' : 'Continue whenever you feel ready'}</span>
      </section>}

      <div className="study-break-content">
        <motion.section className="study-break-copy" initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .12 }}>
          <span className="study-break-kicker"><i aria-hidden="true"/>{confirming ? 'Return when you feel ready' : value.source === 'automatic' ? '35 minutes of focus. A moment for you.' : 'Rest recharges your mind'}</span>
          <h1 id="study-break-title">{confirming ? <>Ready to<br/><em>study again?</em></> : <>BREAK <em>TIME!</em></>}</h1>
          <p id="study-break-message" className="study-break-message">{confirming ? 'Your study timer is still paused. Are you ready to end your break and continue studying?' : 'Now you deserve to take a small break, therefore maximizing your thinking and attention. Rest, go for a short walk, maybe take a nap, or eat some chocolate!!!!'}</p>
          {!confirming && <strong className="study-break-no-scroll">{'(Please don\u2019t scroll tho :))))'}</strong>}
        </motion.section>

        <footer className="study-break-controls">
          {value.stage === 'prompt' && value.source === 'manual' && <div className="study-break-options" role="group" aria-label="Choose break length">{[5, 7, 10].map((option) => <button type="button" key={option} disabled={busy} aria-pressed={minutes === option} className={minutes === option ? 'selected' : ''} onClick={() => setMinutes(option)}>{minutes === option && <Check aria-hidden="true"/>}{option} <span>min</span></button>)}</div>}
          {value.stage === 'resting' && <p className="study-break-resting-note">{secondsLeft ? 'Timer paused. No rush. Just rest.' : 'Take your time. Continue when you’re ready.'}</p>}
          {error && <p className="break-start-error" role="alert">{error}</p>}
          <div className="study-break-actions">
            {confirming ? <>
              <button type="button" className="study-break-primary" disabled={busy} onClick={() => void confirmReturn()}>{busy ? 'Returning...' : 'Yes, continue studying'}<ArrowRight aria-hidden="true"/></button>
              <button type="button" className="study-break-secondary" disabled={busy} onClick={onKeepResting}>Keep resting</button>
            </> : value.stage === 'resting' ? <button type="button" className="study-break-primary" onClick={onRequestEnd}>End Break &amp; Continue Studying<ArrowRight aria-hidden="true"/></button> : value.source === 'automatic' ? <>
              <button type="button" className="study-break-primary" onClick={onStartAutomatic}>Take a 5-minute break<TimerReset aria-hidden="true"/></button>
              <button type="button" className="study-break-secondary" onClick={onContinueAutomatic}>Continue studying</button>
            </> : <>
              <button type="button" className="study-break-primary" disabled={busy || manualCount >= manualLimit} onClick={() => void startManual()}>{busy ? 'Starting...' : `Start ${minutes}-minute break`}<TimerReset aria-hidden="true"/></button>
            </>}
          </div>
        </footer>
      </div>
    </motion.div>, document.body,
  );
}
