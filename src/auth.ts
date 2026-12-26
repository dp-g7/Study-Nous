import { createAuthClient } from '@neon/neon-js/auth';

export const neonAuthUrl = import.meta.env.VITE_NEON_AUTH_URL?.trim() ?? '';
export const authClient = neonAuthUrl ? createAuthClient(neonAuthUrl) : null;

export async function getManagedAuthToken() {
  if (!authClient) return null;
  const result = await authClient.getSession();
  return result.data?.session?.token ?? null;
}
