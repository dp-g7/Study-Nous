import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GenerationError, GenerationFeedback } from './generation-feedback';

describe('GenerationFeedback', () => {
  it('announces an animated, accessible loading state for quizzes', () => {
    const markup = renderToStaticMarkup(createElement(GenerationFeedback, { kind: 'quiz', state: 'loading' }));

    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('Building your quiz');
    expect(markup).toContain('generation-feedback-pulse');
  });

  it('announces successful flashcard generation with the generated count', () => {
    const markup = renderToStaticMarkup(createElement(GenerationFeedback, { kind: 'flashcards', state: 'success', count: 12 }));

    expect(markup).toContain('role="status"');
    expect(markup).toContain('12 flashcards are ready');
  });

  it('announces successful quiz generation with the generated question count', () => {
    const markup = renderToStaticMarkup(createElement(GenerationFeedback, { kind: 'quiz', state: 'success', count: 5 }));

    expect(markup).toContain('Your quiz is ready with 5 questions.');
  });

  it('exposes generation failures as an accessible alert', () => {
    const markup = renderToStaticMarkup(createElement(GenerationError, null, 'Could not create the quiz. Please try again.'));

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Could not create the quiz. Please try again.');
  });
});
