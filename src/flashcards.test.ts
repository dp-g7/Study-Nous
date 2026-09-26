import { describe, expect, it } from 'vitest';
import {
  consumeSelectedFlashcardDeck,
  consumeSelectedFlashcardDeckId,
  getFlashcardAction,
  getSavedFlashcardDecks,
  saveFlashcardDeck,
  selectSavedFlashcardDeck,
  type FlashcardStorage,
} from './flashcards';

class MemoryStorage implements FlashcardStorage {
  private values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe('flashcard completion', () => {
  it('uses Next before the last card and Finish on the last card', () => {
    expect(getFlashcardAction(0, 12)).toBe('next');
    expect(getFlashcardAction(10, 12)).toBe('next');
    expect(getFlashcardAction(11, 12)).toBe('finish');
  });

  it('stores a completed deck in the library', () => {
    const storage = new MemoryStorage();
    const deck = {
      id: 'biology-1',
      title: 'Biology · Cell biology',
      cards: [{ front: 'Nucleus', back: 'Stores DNA.' }],
    };

    saveFlashcardDeck(deck, storage);

    expect(getSavedFlashcardDecks(storage)).toMatchObject([deck]);
  });

  it('opens the selected saved deck from the library exactly once', () => {
    const storage = new MemoryStorage();
    const deck = {
      id: 'custom-1',
      title: 'Cell membranes',
      cards: [{ front: 'Membrane', back: 'Controls exchange.' }],
    };
    saveFlashcardDeck(deck, storage);
    selectSavedFlashcardDeck(deck.id, storage);

    expect(consumeSelectedFlashcardDeck(storage)).toMatchObject(deck);
    expect(consumeSelectedFlashcardDeck(storage)).toBeNull();
  });

  it('consumes an API-backed deck id even when the deck is not cached in browser storage', () => {
    const storage = new MemoryStorage();
    selectSavedFlashcardDeck('db-deck-uuid', storage);

    expect(consumeSelectedFlashcardDeckId(storage)).toBe('db-deck-uuid');
    expect(consumeSelectedFlashcardDeckId(storage)).toBeNull();
  });
});
