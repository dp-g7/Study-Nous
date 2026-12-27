import { describe, expect, it } from 'vitest';
import { clearAccountStorage, createAccountStorage } from './account-storage';

class MemoryStorage {
  private values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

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

describe('account-scoped browser storage', () => {
  it('keeps one signed-in account from reading or removing another account’s values', () => {
    const sharedStorage = new MemoryStorage();
    const firstAccount = createAccountStorage(sharedStorage, 'neon-user-a');
    const secondAccount = createAccountStorage(sharedStorage, 'neon-user-b');

    firstAccount.setItem('profile-identity', 'First student');
    secondAccount.setItem('profile-identity', 'Second student');
    secondAccount.removeItem('profile-identity');

    expect(firstAccount.getItem('profile-identity')).toBe('First student');
    expect(secondAccount.getItem('profile-identity')).toBeNull();
  });

  it('rejects an empty identity so private data cannot fall back to a shared namespace', () => {
    expect(() => createAccountStorage(new MemoryStorage(), '  ')).toThrow('A signed-in account ID is required.');
  });

  it('clears only the deleted account’s namespaced browser data', () => {
    const sharedStorage = new MemoryStorage();
    const firstAccount = createAccountStorage(sharedStorage, 'neon-user-a');
    const secondAccount = createAccountStorage(sharedStorage, 'neon-user-b');
    firstAccount.setItem('profile-identity', 'First student');
    firstAccount.setItem('library:flashcards', 'private cards');
    secondAccount.setItem('profile-identity', 'Second student');

    clearAccountStorage(sharedStorage, 'neon-user-a');

    expect(firstAccount.getItem('profile-identity')).toBeNull();
    expect(firstAccount.getItem('library:flashcards')).toBeNull();
    expect(secondAccount.getItem('profile-identity')).toBe('Second student');
  });
});
