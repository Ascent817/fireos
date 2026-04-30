import { NextRequest, NextResponse } from 'next/server';
import { authApi, ApiError } from '@/lib/api-client';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, TOKEN_COOKIE_OPTIONS } from '@/lib/auth';

/**
 * BFF: Login route — proxies to the NestJS API and sets HttpOnly cookies.
 * The browser client never sees or handles the actual tokens.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { email: string; password: string };
    const result = await authApi.login(body.email, body.password);

    if (!result.requiresMfa && result.tokens) {
      // MFA not enabled — set tokens directly (should be rare in production)
      const response = NextResponse.json({ requiresMfa: false });
      response.cookies.set(ACCESS_TOKEN_COOKIE, result.tokens.accessToken, {
        ...TOKEN_COOKIE_OPTIONS,
        maxAge: result.tokens.expiresIn,
      });
      response.cookies.set(REFRESH_TOKEN_COOKIE, result.tokens.refreshToken, {
        ...TOKEN_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60,
      });
      return response;
    }

    // MFA required — return session token for the MFA step
    return NextResponse.json({ requiresMfa: true, sessionToken: result.sessionToken });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
