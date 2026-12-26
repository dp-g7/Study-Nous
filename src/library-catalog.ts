import type { MaterialRecord } from './api';

export type LibraryFilter = 'all' | 'notes' | 'documents' | 'flashcards' | 'quizzes';

export type LibraryMaterialKind = 'image' | 'note' | 'document';

export function getLibraryMaterialKind(material: MaterialRecord): LibraryMaterialKind {
  const extension = material.originalName.split('.').pop()?.toLowerCase() ?? '';
  if (material.contentType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(extension)) return 'image';
  if (material.contentType === 'text/plain' || material.contentType === 'text/markdown' || ['txt', 'md'].includes(extension)) return 'note';
  return 'document';
}

function isNote(material: MaterialRecord): boolean {
  return getLibraryMaterialKind(material) !== 'document';
}

export function filterLibraryMaterials(
  materials: MaterialRecord[],
  query: string,
  filter: LibraryFilter,
): MaterialRecord[] {
  if (filter === 'flashcards' || filter === 'quizzes') return [];

  const normalizedQuery = query.trim().toLocaleLowerCase();
  return materials.filter((material) => {
    const matchesCategory = filter === 'all'
      || (filter === 'notes' && isNote(material))
      || (filter === 'documents' && !isNote(material));
    const searchableText = `${material.title} ${material.originalName}`.toLocaleLowerCase();
    return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });
}

export function filterLibraryDecks<T extends { title: string }>(decks: T[], query: string): T[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return decks.filter((deck) => !normalizedQuery || deck.title.toLocaleLowerCase().includes(normalizedQuery));
}
