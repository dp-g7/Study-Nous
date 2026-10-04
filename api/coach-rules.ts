import type { z } from 'zod';
import type { socraticReplySchema } from './gemini';

type CoachReply = z.infer<typeof socraticReplySchema>;

export const safeCoachFallback = 'Let us work through one step together. What have you tried so far, and where does your reasoning first get stuck?';

export function chatThreadBelongsToSession(threadSessionId: string | null | undefined, requestedSessionId: string | null | undefined) {
  return typeof threadSessionId === 'string' && threadSessionId.length > 0 && threadSessionId === requestedSessionId;
}

export function finalizeSocraticReply(reply: CoachReply, auditSafe: boolean): string {
  if (reply.intent === 'conversation') return auditSafe ? reply.coachMessage.trim() : safeCoachFallback;
  const draft = [reply.coachMessage, reply.hint, reply.guidingQuestion].map((part) => part.trim()).filter(Boolean).join(' ');
  if (!auditSafe) return safeCoachFallback;
  if (!reply.guidingQuestion.trim().endsWith('?') || (draft.match(/\?/g) ?? []).length !== 1) return safeCoachFallback;
  if ((!reply.directAnswerGiven && /\b(?:the|correct|final) answer\s*(?:is|:)/i.test(draft)) || /\b(?:the|final) solution\s*(?:is|:)|\b(?:just copy|submit this)\b/i.test(draft)) return safeCoachFallback;
  return draft;
}
