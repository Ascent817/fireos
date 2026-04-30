/**
 * BFF routes for shifts.
 *
 * POST /api/shifts  — start a new shift (OFFICER+)
 * GET  /api/shifts  — list shifts for the current station
 */
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

/** Start a new shift */
export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  try {
    const body = (await request.json()) as unknown;
    const apiRes = await fetch(`${API_URL}/api/v1/shifts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const json = (await apiRes.json()) as unknown;
    return NextResponse.json(json, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { message: 'Could not reach API server' } }, { status: 502 });
  }
}

/** List shifts for the current station */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams.toString();

  try {
    const apiRes = await fetch(
      `${API_URL}/api/v1/shifts${searchParams ? `?${searchParams}` : ''}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      },
    );

    const json = (await apiRes.json()) as unknown;
    return NextResponse.json(json, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { message: 'Could not reach API server' } }, { status: 502 });
  }
}
