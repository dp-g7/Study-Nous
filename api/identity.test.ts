import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createLocalJWKSet, exportJWK, SignJWT } from 'jose';
import { profileIdForAuthSubject, profileIdForManagedAuthToken } from './identity';

describe('Managed Auth identity', () => {
  it('maps one verified subject to one stable database UUID', () => {
    const first = profileIdForAuthSubject('neon-user-123');
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(profileIdForAuthSubject('neon-user-123')).toBe(first);
    expect(profileIdForAuthSubject('neon-user-456')).not.toBe(first);
  });

  it('accepts only a valid EdDSA token from the configured issuer', async () => {
    const issuer = 'https://example.neonauth.test';
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const jwk = await exportJWK(publicKey);
    const jwks = createLocalJWKSet({ keys: [{ ...jwk, kid: 'study-test-key', alg: 'EdDSA', use: 'sig' }] });
    const token = await new SignJWT({}).setProtectedHeader({ alg: 'EdDSA', kid: 'study-test-key' }).setIssuer(issuer).setSubject('neon-user-123').setIssuedAt().setExpirationTime('5m').sign(privateKey);

    await expect(profileIdForManagedAuthToken(token, jwks, issuer)).resolves.toBe(profileIdForAuthSubject('neon-user-123'));
    await expect(profileIdForManagedAuthToken(token, jwks, 'https://wrong.neonauth.test')).rejects.toThrow();
  });
});
