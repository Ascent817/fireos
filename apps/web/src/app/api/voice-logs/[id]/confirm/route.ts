/**
 * BFF route: PATCH /api/voice-logs/:id/confirm
 * Forwards the confirmation payload to the NestJS API.
 */
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as unknown;

  try {
    const apiRes = await fetch(`${API_URL}/api/v1/voice-logs/${id}/confirm`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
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
