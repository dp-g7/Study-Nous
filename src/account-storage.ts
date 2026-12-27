export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface EnumerableStorage extends AccountStorage {
  readonly length: number;
  key(index: number): string | null;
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

export function clearAccountStorage(storage: EnumerableStorage, accountId: string): void {
  const normalizedId = accountId.trim();
  if (!normalizedId) return;
  const prefix = `studynous:account:${encodeURIComponent(normalizedId)}:`;
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index);
    if (key?.startsWith(prefix)) storage.removeItem(key);
  }
}
