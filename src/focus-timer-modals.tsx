import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock3, Play } from 'lucide-react';

type ReadyToFocusModalProps = {
  title: string;
  subject: string;
  defaultMinutes: number;
  error: string;
  onStart: (minutes: number) => Promise<boolean>;
  onNotNow: () => void;
};

export function ReadyToFocusModal({ title, subject, defaultMinutes, error, onStart, onNotNow }: ReadyToFocusModalProps) {
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [starting, setStarting] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMinutes(defaultMinutes);
    startRef.current?.focus();
  }, [defaultMinutes]);

  const canStart = Number.isInteger(minutes) && minutes >= 1 && minutes <= 480 && !starting;

  return <motion.div className="modal-backdrop focus-flow-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.section className="focus-flow-modal" role="dialog" aria-modal="true" aria-labelledby="focus-ready-title" initial={{ opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98 }} transition={{ duration: .2 }} onKeyDown={(event) => {
      if (event.key === 'Escape' && !starting) { event.preventDefault(); onNotNow(); }
      if (event.key === 'Tab') {
        const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled])');
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
      <span className="focus-flow-kicker"><Clock3 aria-hidden="true"/> Your session is ready</span>
      <h2 id="focus-ready-title">Ready to focus?</h2>
      <p>Your study session is ready. Start a timer now?</p>
      <div className="focus-flow-context"><strong>{subject}</strong><span aria-hidden="true">·</span><span>{title}</span></div>
      <label className="focus-flow-duration">Timer length <span><input aria-label="Timer length in minutes" type="number" min="1" max="480" step="1" value={minutes || ''} onChange={(event) => setMinutes(Number(event.target.value))}/> min</span></label>
      {error && <p className="focus-flow-error" role="alert">{error}</p>}
      <div className="focus-flow-actions">
        <button type="button" className="secondary focus-flow-dismiss" disabled={starting} onClick={onNotNow}>Not now</button>
        <button ref={startRef} type="button" className="primary action-primary focus-flow-start" disabled={!canStart} onClick={async () => { setStarting(true); try { if (await onStart(minutes)) onNotNow(); } finally { setStarting(false); } }}>{starting ? 'Starting...' : 'Start Timer'} <Play fill="currentColor"/></button>
      </div>
    </motion.section>
  </motion.div>;
}

type FocusCompletionModalProps = {
  minutes: number;
  error: string;
  saving: boolean;
  onFinishSession: () => void;
  onKeepStudying: () => void;
};

export function FocusCompletionModal({ minutes, error, saving, onFinishSession, onKeepStudying }: FocusCompletionModalProps) {
  const durationCopy = minutes < 1 ? 'less than a minute' : `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;

  return <motion.div className="modal-backdrop focus-flow-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.section className="focus-flow-modal focus-flow-complete" role="dialog" aria-modal="true" aria-labelledby="focus-complete-title" initial={{ opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98 }} transition={{ duration: .2 }} onKeyDown={(event) => { if (event.key === 'Escape' && !saving) { event.preventDefault(); onKeepStudying(); } }}>
      <span className="focus-flow-kicker"><Check aria-hidden="true"/> Focus block complete</span>
      <h2 id="focus-complete-title">Session complete.</h2>
      <p>Nice work — {durationCopy} focused.</p>
      {error && <p className="focus-flow-error" role="alert">{error}</p>}
      <div className="focus-flow-actions">
        <button type="button" className="secondary focus-flow-dismiss" disabled={saving} onClick={onKeepStudying}>Keep Studying</button>
        <button type="button" className="primary action-primary focus-flow-start" disabled={saving} onClick={onFinishSession}>{saving ? 'Saving…' : 'Finish Session'} <Check/></button>
      </div>
    </motion.section>
  </motion.div>;
}
