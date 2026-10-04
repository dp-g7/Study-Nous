export const profileAvatarOptions = [
  { id: 'boy-1', label: 'Boy 1', src: '/profile-avatars/boy-1.png' },
  { id: 'boy-2', label: 'Boy 2', src: '/profile-avatars/boy-2.png' },
  { id: 'girl-1', label: 'Girl 1', src: '/profile-avatars/girl-1.png' },
  { id: 'girl-2', label: 'Girl 2', src: '/profile-avatars/girl-2.png' },
] as const;

export type ProfileAvatarId = typeof profileAvatarOptions[number]['id'];
export type ProfileIdentity = { displayName: string; avatarId: ProfileAvatarId };

export const profileIdentityStorageKey = 'studynous:profile-identity';
export const defaultProfileIdentity: ProfileIdentity = { displayName: 'Dionysis', avatarId: 'boy-1' };

export function normalizeDisplayName(value: string) {
  return Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, 32).join('').trim();
}

function isAvatarId(value: unknown): value is ProfileAvatarId {
  return typeof value === 'string' && profileAvatarOptions.some((avatar) => avatar.id === value);
}

export function readProfileIdentity(storage?: Pick<Storage, 'getItem'>): ProfileIdentity {
  try {
    const source = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
    const stored = source?.getItem(profileIdentityStorageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (parsed && typeof parsed === 'object') {
        const candidate = parsed as { displayName?: unknown; avatarId?: unknown };
        const displayName = typeof candidate.displayName === 'string' ? normalizeDisplayName(candidate.displayName) : '';
        if (displayName) return { displayName, avatarId: isAvatarId(candidate.avatarId) ? candidate.avatarId : defaultProfileIdentity.avatarId };
      }
    }

    // Keep the name users already saved in StudyNous, and migrate it into the single identity record.
    const legacyName = source?.getItem('studynous:userName') || source?.getItem('userName') || '';
    return { ...defaultProfileIdentity, displayName: normalizeDisplayName(legacyName) || defaultProfileIdentity.displayName };
  } catch {
    return defaultProfileIdentity;
  }
}

export function persistProfileIdentity(identity: ProfileIdentity, storage?: Pick<Storage, 'setItem'>) {
  try {
    const target = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
    target?.setItem(profileIdentityStorageKey, JSON.stringify(identity));
  } catch {
    // The app remains usable when browser storage is disabled or full.
  }
}

export function avatarSourceFor(id: ProfileAvatarId) {
  return profileAvatarOptions.find((avatar) => avatar.id === id)?.src ?? profileAvatarOptions[0].src;
}
