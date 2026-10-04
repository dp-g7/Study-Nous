import { describe, expect, it } from 'vitest';
import { RateLimiter } from './security';

describe('API rate limiting', () => {
  it('limits repeated requests and opens the window after it expires', () => {
    let now = 50_000;
    const limiter = new RateLimiter({ maxAttempts: 2, windowMs: 1_000, now: () => now });

    expect(limiter.allow('demo-ip')).toBe(true);
    expect(limiter.allow('demo-ip')).toBe(true);
    expect(limiter.allow('demo-ip')).toBe(false);
    now += 1_001;
    expect(limiter.allow('demo-ip')).toBe(true);
  });
});
