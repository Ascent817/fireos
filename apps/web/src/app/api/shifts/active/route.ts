/**
 * BFF route — get the currently active shift.
 *
 * GET /api/shifts/active
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  try {
    const apiRes = await fetch(`${API_URL}/api/v1/shifts/active`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    const json = (await apiRes.json()) as unknown;
    return NextResponse.json(json, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { message: 'Could not reach API server' } }, { status: 502 });
  }
}
