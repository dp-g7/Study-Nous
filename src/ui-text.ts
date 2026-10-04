const repairs = new Map<string, string>([
  [String.fromCodePoint(0x039e, 0x00b2, 0x03b2, 0x201a, 0x00ac, 0x0392, 0x00a6), '...'],
  [String.fromCodePoint(0x039e, 0x2019, 0x0392, 0x00b7), ' | '],
  [String.fromCodePoint(0x039e, 0x00b2, 0x03b2, 0x201a, 0x00ac, 0x03b2, 0x20ac, 0x009d), ' - '],
  [String.fromCodePoint(0x039e, 0x00b2, 0x03b2, 0x201a, 0x00ac, 0x03b2, 0x201e, 0x0386), "'"],
  [String.fromCodePoint(0x039e, 0x00b2, 0x03b2, 0x201a, 0x00ac), ' - '],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x2122), "'"],
  [String.fromCodePoint(0x03b2, 0x2020, 0x2019), ' -> '],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x201d), ' - '],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x2026), '...'],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x00a6), '...'],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x009c), '"'],
  [String.fromCodePoint(0x03b2, 0x20ac, 0x009d), '"'],
  [String.fromCodePoint(0x03b2, 0x201e, 0x0386), "'"],
  [String.fromCodePoint(0x0392, 0x00b7), ' | '],
  [String.fromCodePoint(0x0392, 0x00a0, 0x007e), ' - '],
]);

const repairPattern = new RegExp([...repairs.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|'), 'g');

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function cleanUiText(value: string) {
  return value
    .replace(repairPattern, (fragment) => repairs.get(fragment) ?? '')
    .replace(/\uFFFD/g, '')
    .replace(/[\u007F-\u009F]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .trim();
}

export function cleanUiTextTree<T>(value: T): T {
  if (typeof value === 'string') return cleanUiText(value) as T;
  if (Array.isArray(value)) return value.map((item) => cleanUiTextTree(item)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, cleanUiTextTree(nested)])) as T;
  }
  return value;
}
