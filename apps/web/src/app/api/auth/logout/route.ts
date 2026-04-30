import { NextResponse } from 'next/server';
import { authApi } from '@/lib/api-client';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, getAccessToken } from '@/lib/auth';

/** BFF: Logout — revokes session server-side and clears cookies */
export async function POST() {
  const token = await getAccessToken();

  if (token) {
    try {
      await authApi.logout(token);
    } catch {
      // Even if the API call fails, clear the cookies
    }
  }

  const response = NextResponse.json({ success: true });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);
  return response;
}
