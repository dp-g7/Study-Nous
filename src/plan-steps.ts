export type PlanStepStatus = 'not_started' | 'in_progress' | 'completed';

export type PlanStepSummary = {
  id: string;
  planId: string;
  stepNumber: number;
  status?: PlanStepStatus;
};

export type PlanStepsScreen<T extends PlanStepSummary> = { kind: 'overview' } | { kind: 'detail'; step: T };

export function resolvePlanStepsScreen<T extends PlanStepSummary>(steps: T[], openStepId: string | null): PlanStepsScreen<T> {
  if (!openStepId) return { kind: 'overview' };
  const step = steps.find((item) => item.id === openStepId);
  return step ? { kind: 'detail', step } : { kind: 'overview' };
}

export function nextSessionForPlanSteps<Step extends { sourceSessionId: string }, Session extends { id: string; status: string }>(steps: Step[], sessions: Session[]): Session | undefined {
  const sessionsById = new Map(sessions.map((session) => [session.id, session]));
  const related = steps.map((step) => sessionsById.get(step.sourceSessionId)).filter((session): session is Session => !!session);
  return related.find((session) => session.status === 'in_progress') ?? related.find((session) => session.status === 'planned');
}

export function stepsForPlan<T extends PlanStepSummary>(steps: T[], planId: string | null): T[] {
  if (!planId) return [];
  return steps.filter((step) => step.planId === planId).slice().sort((a, b) => a.stepNumber - b.stepNumber);
}

export function planStepStatusLabel(status: PlanStepStatus): string {
  if (status === 'in_progress') return 'In progress';
  if (status === 'completed') return 'Completed';
  return 'Not started';
}
