/**
 * Server-side auth helpers for Next.js Server Components and API routes.
 * Reads the access token from cookies and validates it with the API.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authApi, ApiError } from './api-client';

export const ACCESS_TOKEN_COOKIE = 'fireos_access_token';
export const REFRESH_TOKEN_COOKIE = 'fireos_refresh_token';

/** Retrieves the access token from cookies (server-side only) */
export async function getAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

/** Gets the current user's profile, redirecting to login if not authenticated */
export async function requireAuth() {
  const token = await getAccessToken();
  if (!token) redirect('/login');

  try {
    const user = await authApi.getProfile(token);
    return { user, token };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      redirect('/login');
    }
    throw err;
  }
}

/** Cookie options for secure token storage */
export const TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env['NODE_ENV'] === 'production',
  sameSite: 'strict' as const,
  path: '/',
};
