type RateLimitOptions = { maxAttempts?: number; windowMs?: number; now?: () => number };

export class RateLimiter {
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
