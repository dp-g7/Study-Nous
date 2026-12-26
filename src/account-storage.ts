export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createAccountStorage(storage: AccountStorage, accountId: string): AccountStorage {
  const normalizedId = accountId.trim();
  if (!normalizedId) throw new Error('A signed-in account ID is required.');

  const prefix = `studynous:account:${encodeURIComponent(normalizedId)}:`;
  return {
    getItem: (key) => storage.getItem(`${prefix}${key}`),
    setItem: (key, value) => storage.setItem(`${prefix}${key}`, value),
    removeItem: (key) => storage.removeItem(`${prefix}${key}`),
  };
}
