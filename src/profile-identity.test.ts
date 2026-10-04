import { describe, expect, it } from 'vitest';
import {
  defaultProfileIdentity,
  normalizeDisplayName,
  persistProfileIdentity,
  profileIdentityStorageKey,
  readProfileIdentity,
} from './profile-identity';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe('StudyNous profile identity', () => {
  it('trims and bounds the display name without allowing it to become empty', () => {
    expect(normalizeDisplayName('  Ada   Lovelace  ')).toBe('Ada Lovelace');
    expect(normalizeDisplayName('   ')).toBe('');
    expect(normalizeDisplayName('A'.repeat(40))).toHaveLength(32);
  });

  it('keeps existing saved names when migrating to the identity record', () => {
    const storage = memoryStorage({ 'studynous:userName': '  Sam   Lee ' });
    expect(readProfileIdentity(storage)).toEqual({ ...defaultProfileIdentity, displayName: 'Sam Lee' });
  });

  it('persists one selected avatar and name together and restores them', () => {
    const storage = memoryStorage();
    const identity = { displayName: 'Mina', avatarId: 'girl-2' as const };
    persistProfileIdentity(identity, storage);
    expect(storage.getItem(profileIdentityStorageKey)).toBe(JSON.stringify(identity));
    expect(readProfileIdentity(storage)).toEqual(identity);
  });

  it('recovers a saved name if an unknown avatar identifier is stored', () => {
    const storage = memoryStorage({ [profileIdentityStorageKey]: JSON.stringify({ displayName: 'Noah', avatarId: 'missing' }) });
    expect(readProfileIdentity(storage)).toEqual({ displayName: 'Noah', avatarId: defaultProfileIdentity.avatarId });
  });
});
