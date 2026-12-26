import { createHash } from 'node:crypto';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';

const profileNamespace = Buffer.from('6cbbfbb70c994650a61004a3c0f377e1', 'hex');

export function profileIdForAuthSubject(subject: string) {
  const digest = createHash('sha1').update(profileNamespace).update(subject, 'utf8').digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = bytes.toString('hex');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

export class ManagedAuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ManagedAuthConfigurationError';
  }
}

let remoteJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let configuredIssuer: string | undefined;

function managedAuthVerifier() {
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!jwksUrl || !baseUrl) throw new ManagedAuthConfigurationError('Neon Managed Auth is not enabled for this Function.');
  if (!remoteJwks || !configuredIssuer) {
    try {
      remoteJwks = createRemoteJWKSet(new URL(jwksUrl));
      configuredIssuer = new URL(baseUrl).origin;
    } catch {
      throw new ManagedAuthConfigurationError('Neon Managed Auth configuration is invalid.');
    }
  }
  return { jwks: remoteJwks, issuer: configuredIssuer };
}

export async function profileIdForManagedAuthToken(token: string, jwks: JWTVerifyGetKey, issuer: string) {
  const { payload } = await jwtVerify(token, jwks, { issuer, algorithms: ['EdDSA'] });
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 255) return null;
  return profileIdForAuthSubject(payload.sub);
}

export async function resolveManagedAuthProfileId(request: Request): Promise<string | null> {
  const authorization = request.headers.get('authorization');
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token || token.length > 8192) return null;
  const { jwks, issuer } = managedAuthVerifier();
  try {
    return await profileIdForManagedAuthToken(token, jwks, issuer);
  } catch (error) {
    if (error instanceof errors.JOSEError && !['ERR_JWKS_TIMEOUT', 'ERR_JWKS_INVALID', 'ERR_JWKS_MULTIPLE_MATCHING_KEYS'].includes(error.code)) return null;
    throw error;
  }
}
