import { describe, expect, it } from 'vitest';
import { nextSessionForPlanSteps, planStepStatusLabel, resolvePlanStepsScreen, stepsForPlan } from './plan-steps';

describe('Study Central plan steps', () => {
  it('shows only the persisted steps for the selected plan in step order', () => {
    const steps = [
      { id: 'b', planId: 'plan-a', stepNumber: 2 },
      { id: 'x', planId: 'plan-b', stepNumber: 1 },
      { id: 'a', planId: 'plan-a', stepNumber: 1 },
    ];

    expect(stepsForPlan(steps, 'plan-a').map((step) => step.id)).toEqual(['a', 'b']);
    expect(stepsForPlan(steps, null)).toEqual([]);
  });

  it('uses clear user-facing status labels', () => {
    expect(planStepStatusLabel('not_started')).toBe('Not started');
    expect(planStepStatusLabel('in_progress')).toBe('In progress');
    expect(planStepStatusLabel('completed')).toBe('Completed');
  });

  it('opens the plan board by default and only opens the explicitly requested step', () => {
    const steps = [
      { id: 'step-a', planId: 'plan-a', stepNumber: 1 },
      { id: 'step-b', planId: 'plan-a', stepNumber: 2 },
    ];

    expect(resolvePlanStepsScreen(steps, null)).toEqual({ kind: 'overview' });
    expect(resolvePlanStepsScreen(steps, 'missing')).toEqual({ kind: 'overview' });
    expect(resolvePlanStepsScreen(steps, 'step-b')).toEqual({ kind: 'detail', step: steps[1] });
  });

  it('starts only a real planned or in-progress session referenced by this plan', () => {
    const steps = [
      { sourceSessionId: 'done-session' },
      { sourceSessionId: 'cancelled-session' },
      { sourceSessionId: 'planned-session' },
    ];
    const sessions = [
      { id: 'done-session', status: 'completed' },
      { id: 'cancelled-session', status: 'cancelled' },
      { id: 'planned-session', status: 'planned' },
      { id: 'unrelated-session', status: 'planned' },
    ];

    expect(nextSessionForPlanSteps(steps, sessions)).toEqual(sessions[2]);
    expect(nextSessionForPlanSteps(steps.slice(0, 2), sessions)).toBeUndefined();
  });
});
