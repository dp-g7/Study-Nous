import { createHmac, timingSafeEqual } from 'node:crypto';

const tokenLifetimeMs = 8 * 60 * 60 * 1000;
const digest = (value: string) => createHmac('sha256', 'studynous-demo-passcode').update(value).digest();

export function passcodesMatch(expected: string, supplied: string): boolean {
  return timingSafeEqual(digest(expected), digest(supplied));
}

export function issueDemoToken(passcode: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ expiresAt: now + tokenLifetimeMs })).toString('base64url');
  const signature = createHmac('sha256', passcode).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyDemoToken(token: string, passcode: string, now = Date.now()): boolean {
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return false;

  const expected = createHmac('sha256', passcode).update(payload).digest();
  let supplied: Buffer;
  try {
    supplied = Buffer.from(signature, 'base64url');
  } catch {
    return false;
  }
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return false;

  try {
    const decoded: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof decoded === 'object' && decoded !== null &&
      'expiresAt' in decoded && typeof decoded.expiresAt === 'number' && decoded.expiresAt > now;
  } catch {
    return false;
  }
}

type RateLimitOptions = { maxAttempts?: number; windowMs?: number; now?: () => number };

export class DemoPasscodeRateLimiter {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(options: RateLimitOptions = {}) {
    this.maxAttempts = options.maxAttempts ?? 8;
    this.windowMs = options.windowMs ?? 15 * 60 * 1000;
    this.now = options.now ?? Date.now;
  }

  allow(key: string): boolean {
    const now = this.now();
    key = key.slice(0, 200);
    if (this.attempts.size > 10_000) {
      for (const [candidate, entry] of this.attempts) {
        if (entry.resetAt <= now) this.attempts.delete(candidate);
      }
      while (this.attempts.size > 10_000) this.attempts.delete(this.attempts.keys().next().value!);
    }
    const current = this.attempts.get(key);
    if (!current || current.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (current.count >= this.maxAttempts) return false;
    current.count += 1;
    return true;
  }
}
