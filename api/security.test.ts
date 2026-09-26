import { describe, expect, it } from 'vitest';
import {
  DemoPasscodeRateLimiter,
  issueDemoToken,
  passcodesMatch,
  verifyDemoToken,
} from './security';

describe('shared demo access', () => {
  it('compares passcodes without accepting a wrong value', () => {
    expect(passcodesMatch('demo-pass-123', 'demo-pass-123')).toBe(true);
    expect(passcodesMatch('demo-pass-123', 'demo-pass-124')).toBe(false);
    expect(passcodesMatch('demo-pass-123', 'short')).toBe(false);
  });

  it('issues a signed bearer token that expires after eight hours', () => {
    const now = 1_800_000_000_000;
    const token = issueDemoToken('demo-pass-123', now);

    expect(verifyDemoToken(token, 'demo-pass-123', now + 1)).toBe(true);
    expect(verifyDemoToken(token, 'demo-pass-123', now + 8 * 60 * 60 * 1000 + 1)).toBe(false);
    expect(verifyDemoToken(`${token}x`, 'demo-pass-123', now + 1)).toBe(false);
    expect(verifyDemoToken(token, 'different-secret', now + 1)).toBe(false);
  });

  it('rate limits repeated passcode attempts and opens the window after it expires', () => {
    let now = 50_000;
    const limiter = new DemoPasscodeRateLimiter({ maxAttempts: 2, windowMs: 1_000, now: () => now });

    expect(limiter.allow('demo-ip')).toBe(true);
    expect(limiter.allow('demo-ip')).toBe(true);
    expect(limiter.allow('demo-ip')).toBe(false);
    now += 1_001;
    expect(limiter.allow('demo-ip')).toBe(true);
  });
});
