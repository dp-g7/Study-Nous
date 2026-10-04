
import { cleanUiText } from './ui-text';

export interface FlashcardStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SavedFlashcardDeck {
  id: string;
  title: string;
  cards: { front: string; back: string }[];
  savedAt: string;
}

const libraryKey = 'studynous:library:flashcards';
const selectedDeckKey = 'studynous:library:selected-flashcards';

export function getFlashcardAction(index: number, count: number): 'next' | 'finish' {
  return index >= count - 1 ? 'finish' : 'next';
}

export function getSavedFlashcardDecks(storage: FlashcardStorage): SavedFlashcardDeck[] {
  const serialized = storage.getItem(libraryKey);
  if (!serialized) return [];

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((deck): deck is SavedFlashcardDeck =>
      typeof deck?.id === 'string' &&
      typeof deck?.title === 'string' &&
      typeof deck?.savedAt === 'string' &&
      Array.isArray(deck?.cards) &&
      deck.cards.every((card: unknown) =>
        typeof card === 'object' && card !== null &&
        typeof (card as { front?: unknown }).front === 'string' &&
        typeof (card as { back?: unknown }).back === 'string'
      )
    ).map((deck) => ({
      ...deck,
      title: cleanUiText(deck.title),
      cards: deck.cards.map((card) => ({ front: cleanUiText(card.front), back: cleanUiText(card.back) })),
    }));
  } catch {
    return [];
  }
}

export function saveFlashcardDeck(
  deck: Omit<SavedFlashcardDeck, 'savedAt'>,
  storage: FlashcardStorage,
): SavedFlashcardDeck {
  const savedDeck: SavedFlashcardDeck = {
    ...deck,
    title: cleanUiText(deck.title),
    cards: deck.cards.map((card) => ({ front: cleanUiText(card.front), back: cleanUiText(card.back) })),
    savedAt: new Date().toISOString(),
  };
  const decks = getSavedFlashcardDecks(storage).filter((existing) => existing.id !== deck.id);
  storage.setItem(libraryKey, JSON.stringify([savedDeck, ...decks]));
  return savedDeck;
}

export function selectSavedFlashcardDeck(id: string, storage: FlashcardStorage): void {
  storage.setItem(selectedDeckKey, id);
}

export function consumeSelectedFlashcardDeckId(storage: FlashcardStorage): string | null {
  const id = storage.getItem(selectedDeckKey);
  storage.removeItem(selectedDeckKey);
  return id;
}

export function consumeSelectedFlashcardDeck(storage: FlashcardStorage): SavedFlashcardDeck | null {
  const id = consumeSelectedFlashcardDeckId(storage);
  if (!id) return null;
  return getSavedFlashcardDecks(storage).find((deck) => deck.id === id) ?? null;
}
