import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

type GenerationKind = 'quiz' | 'flashcards';

export function GenerationFeedback({ kind, state, count }: { kind: GenerationKind; state: 'loading' | 'success'; count?: number }) {
  const label = kind === 'quiz' ? 'quiz' : 'flashcards';
  if (state === 'success') {
    const message = kind === 'quiz'
      ? `Your quiz is ready${count ? ` with ${count} questions` : ''}.`
      : `${count ?? 0} flashcards are ready for review.`;
    return <p className="generation-success" role="status" aria-live="polite"><CheckCircle2 aria-hidden="true"/>{message}</p>;
  }

  const supportingCopy = kind === 'quiz'
    ? 'Reading your material and shaping focused questions.'
    : 'Reading your material and organizing the key ideas.';
  return <section className="generation-feedback" role="status" aria-live="polite" aria-busy="true" aria-label={`Creating ${label}`}>
    <span className="generation-feedback-pulse" aria-hidden="true"><i/><i/><i/></span>
    <span className="generation-feedback-copy"><strong>Building your {label}</strong><small>{supportingCopy}</small></span>
    <span className="generation-feedback-orbit" aria-hidden="true"><i/></span>
  </section>;
}

export function GenerationError({ children }: { children: ReactNode }) {
  return <p className="generation-error" role="alert">{children}</p>;
}
