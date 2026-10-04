export const studyProfileIdHeader = 'X-StudyNous-Profile-ID';
export const studyProfileStorageKey = 'studynous:profile-id';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let memoryProfileId: string | null = null;

export function isStudyProfileId(value: string | null | undefined): value is string {
  return !!value && uuidPattern.test(value);
}

export function getStudyProfileId(
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  createId: () => string = () => globalThis.crypto.randomUUID(),
) {
  let savedId: string | null = null;
  try {
    savedId = storage?.getItem(studyProfileStorageKey) ?? null;
  } catch {
    savedId = memoryProfileId;
  }
  if (isStudyProfileId(savedId)) {
    memoryProfileId = savedId;
    return savedId;
  }

  const nextId = createId();
  if (!isStudyProfileId(nextId)) throw new Error('The local study profile ID must be a UUID.');
  memoryProfileId = nextId;
  try {
    storage?.setItem(studyProfileStorageKey, nextId);
  } catch {
    // Keep this profile stable for the lifetime of the current page if storage is disabled.
  }
  return nextId;
}
