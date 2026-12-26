import { motion } from 'framer-motion';
import { Brain, Sparkles } from 'lucide-react';

export function RecallCard({ question, answer, revealed, number, total, onToggle }: {
  question: string;
  answer: string;
  revealed: boolean;
  number: number;
  total: number;
  onToggle: () => void;
}) {
  return <motion.button type="button" className="reference-flashcard recall-paper-card"
    aria-label={`Flashcard ${number} of ${total}: ${revealed ? 'hide answer' : 'reveal answer'}`}
    aria-pressed={revealed} onClick={onToggle}
    animate={{ rotateY: revealed ? 180 : 0 }}
    transition={{ type: 'spring', stiffness: 210, damping: 24 }}>
    <div className="reference-card-face front" aria-hidden={revealed}>
      <span className="reference-kicker">Concept {number}</span>
      <Brain aria-hidden="true"/>
      <h2 dir="auto">{question}</h2>
      <span className="cards-card-underline" aria-hidden="true"/>
      <small>Tap to reveal</small>
    </div>
    <div className="reference-card-face back" aria-hidden={!revealed}>
      <span className="reference-kicker">The idea</span>
      <Sparkles aria-hidden="true"/>
      <p className="cards-card-definition" dir="auto">{answer}</p>
      <small>Rate your recall below</small>
    </div>
  </motion.button>;
}
