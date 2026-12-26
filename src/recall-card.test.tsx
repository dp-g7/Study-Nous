import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RecallCard } from './recall-card';

const props = { question: 'Why is DNA replication semi-conservative?', answer: 'Each new DNA molecule contains one original strand and one newly synthesized strand.', number: 1, total: 12, onToggle: () => undefined };

describe('RecallCard', () => {
  it('exposes the question face and hides the answer from accessibility before revealing', () => {
    const html = renderToStaticMarkup(createElement(RecallCard, { ...props, revealed: false }));
    expect(html).toContain(props.question);
    expect(html).toContain('class="reference-card-face front" aria-hidden="false"');
    expect(html).toContain('class="reference-card-face back" aria-hidden="true"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('exposes the complete answer face after revealing', () => {
    const answer = props.answer.repeat(30);
    const html = renderToStaticMarkup(createElement(RecallCard, { ...props, answer, revealed: true }));
    expect(html).toContain(answer);
    expect(html).toContain('class="reference-card-face front" aria-hidden="true"');
    expect(html).toContain('class="reference-card-face back" aria-hidden="false"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('recall-paper-card');
  });
});
