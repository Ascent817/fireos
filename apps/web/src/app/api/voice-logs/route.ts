/**
 * BFF routes for voice logs.
 *
 * POST  /api/voice-logs  — upload audio (multipart) → forward to API
 * GET   /api/voice-logs  — list voice logs → forward to API
 *
 * The BFF layer:
 *   1. Reads the access token from the HttpOnly cookie (not accessible from JS)
 *   2. Forwards the request to the NestJS API with Bearer auth
 *   3. Returns the API response to the client
 *
 * IMPORTANT: Never expose the access token to client-side JavaScript.
 * It lives only in the HttpOnly cookie and is injected server-side here.
 */
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

/** Upload audio — multipart/form-data forwarded to API */
export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  // Forward the raw FormData to the NestJS API
  // Do NOT set Content-Type manually — let fetch set the multipart boundary
  const formData = await request.formData();

  try {
    const apiRes = await fetch(`${API_URL}/api/v1/voice-logs/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const json = (await apiRes.json()) as unknown;
    return NextResponse.json(json, { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { message: 'Could not reach API server' } },
      { status: 502 },
    );
  }
}

/** List voice logs with optional filters */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams.toString();

  try {
    const apiRes = await fetch(
      `${API_URL}/api/v1/voice-logs${searchParams ? `?${searchParams}` : ''}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        // Never cache voice log lists — always show latest status
        cache: 'no-store',
      },
    );

    const json = (await apiRes.json()) as unknown;
    return NextResponse.json(json, { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { message: 'Could not reach API server' } },
      { status: 502 },
    );
  }
}
