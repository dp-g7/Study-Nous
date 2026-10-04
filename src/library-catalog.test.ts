import { describe, expect, it } from 'vitest';
import type { MaterialRecord } from './api';
import { filterLibraryDecks, filterLibraryMaterials, getLibraryMaterialKind } from './library-catalog';

const materials: MaterialRecord[] = [
  {
    id: 'scan-1', title: 'Cell structure notes', originalName: 'cell-notes.png', contentType: 'image/png',
    sizeBytes: 1024, summary: '', status: 'ready', createdAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'pdf-1', title: 'Cell biology guide', originalName: 'biology.pdf', contentType: 'application/pdf',
    sizeBytes: 2048, summary: '', status: 'ready', createdAt: '2026-10-02T00:00:00.000Z',
  },
  {
    id: 'txt-1', title: 'Revision notes', originalName: 'revision.md', contentType: 'text/markdown',
    sizeBytes: 512, summary: '', status: 'ready', createdAt: '2026-10-03T00:00:00.000Z',
  },
];

describe('Library catalog filters', () => {
  it('gives image notes, written notes, and documents distinct visual kinds', () => {
    expect(getLibraryMaterialKind(materials[0])).toBe('image');
    expect(getLibraryMaterialKind(materials[2])).toBe('note');
    expect(getLibraryMaterialKind(materials[1])).toBe('document');
  });

  it('searches material titles and filenames without case sensitivity', () => {
    expect(filterLibraryMaterials(materials, 'BIOLOGY', 'all').map((item) => item.id)).toEqual(['pdf-1']);
    expect(filterLibraryMaterials(materials, 'cell-notes', 'all').map((item) => item.id)).toEqual(['scan-1']);
  });

  it('separates image and text notes from document files', () => {
    expect(filterLibraryMaterials(materials, '', 'notes').map((item) => item.id)).toEqual(['scan-1', 'txt-1']);
    expect(filterLibraryMaterials(materials, '', 'documents').map((item) => item.id)).toEqual(['pdf-1']);
  });

  it('does not mix materials into the flashcard-only view', () => {
    expect(filterLibraryMaterials(materials, '', 'flashcards')).toEqual([]);
  });

  it('filters saved decks by title while retaining every deck for an empty query', () => {
    const decks = [{ title: 'Cell review' }, { title: 'Physics equations' }];
    expect(filterLibraryDecks(decks, '')).toEqual(decks);
    expect(filterLibraryDecks(decks, 'PHYS')).toEqual([decks[1]]);
  });
});
