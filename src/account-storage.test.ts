import { describe, expect, it } from 'vitest';
import { createAccountStorage } from './account-storage';

class MemoryStorage {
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
});
