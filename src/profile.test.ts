import { describe, expect, it } from 'vitest';
import { getStudyProfileId, isStudyProfileId, studyProfileStorageKey } from './profile';

describe('single-device profile identity', () => {
  it('creates a UUID once and reuses it from local storage', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };
    const createId = () => '0e7f0b10-dc65-49ae-bcd8-d6545295f38b';

    expect(getStudyProfileId(storage, createId)).toBe(createId());
    expect(values.get(studyProfileStorageKey)).toBe(createId());
    expect(getStudyProfileId(storage, () => { throw new Error('should reuse the saved profile'); })).toBe(createId());
  });

  it('replaces invalid stored profile values', () => {
    const values = new Map([[studyProfileStorageKey, 'not-a-uuid']]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };
    const nextId = 'a69c7059-a13e-4e14-b801-b2699115091b';

    expect(isStudyProfileId(nextId)).toBe(true);
    expect(getStudyProfileId(storage, () => nextId)).toBe(nextId);
    expect(values.get(studyProfileStorageKey)).toBe(nextId);
  });
});
