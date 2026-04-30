import { NextRequest, NextResponse } from 'next/server';
import { authApi, ApiError } from '@/lib/api-client';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, TOKEN_COOKIE_OPTIONS } from '@/lib/auth';

/** BFF: MFA verify route — sets HttpOnly cookies on success */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { sessionToken: string; totpCode: string };
    const tokens = await authApi.verifyMfa(body.sessionToken, body.totpCode);

    const response = NextResponse.json({ success: true });
    response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      ...TOKEN_COOKIE_OPTIONS,
      maxAge: tokens.expiresIn,
    });
    response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      ...TOKEN_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'MFA verification failed' }, { status: 500 });
  }
}
