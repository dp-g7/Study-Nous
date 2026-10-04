import { describe, expect, it } from 'vitest';
import { buildQuizHintRequest, isUsefulQuizHint, type QuizHintContext } from './quiz-hints';

const context: QuizHintContext = {
  question: 'What moves across the selectively permeable membrane during osmosis?',
  options: ['Water', 'Glucose', 'Protein', 'Oxygen'],
  correctIndex: 0,
  correctExplanation: 'Water moves across the membrane from lower solute concentration to higher solute concentration.',
  optionExplanations: [
    'Water is the solvent that moves during osmosis.',
    'Glucose is a solute and is not the substance being described here.',
    'Proteins are not the molecules that define osmosis.',
    'Oxygen is a gas and does not define osmosis.',
  ],
  materialText: 'Osmosis is the net movement of water through a selectively permeable membrane toward the side with greater solute concentration.',
};

describe('quiz hint grounding', () => {
  it('accepts a concise hint grounded in both the question and study material', () => {
    expect(isUsefulQuizHint('Focus on the solvent moving through the selectively permeable membrane toward the more concentrated side.', context)).toBe(true);
  });

  it('rejects vague, unrelated, or answer-revealing hints', () => {
    expect(isUsefulQuizHint('Think carefully and choose the best option.', context)).toBe(false);
    expect(isUsefulQuizHint('Think carefully about osmosis and review your notes.', context)).toBe(false);
    expect(isUsefulQuizHint('Review your notes about cell division.', context)).toBe(false);
    expect(isUsefulQuizHint('The answer is water, which crosses the membrane.', context)).toBe(false);
    expect(isUsefulQuizHint('The answer A is supported by the material.', context)).toBe(false);
  });

  it('builds a model request with the exact question, choices, material, and answer-safe guidance', () => {
    const request = buildQuizHintRequest(context);

    expect(request.prompt).toContain(context.question);
    expect(request.prompt).toContain('A. Water');
    expect(request.prompt).toContain(context.materialText);
    expect(request.prompt).toContain('Do not reveal');
  });
});
