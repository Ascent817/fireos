/**
 * API client for communicating with the FireOS NestJS backend.
 * Used in Server Components and BFF API routes (runs on server, never in browser).
 * The access token is retrieved from cookies server-side.
 */

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  revalidate?: number | false;
  tags?: string[];
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, revalidate, tags } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}/api/v1${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    next: {
      revalidate: revalidate ?? 0, // Default: no cache (always fresh for safety data)
      tags,
    },
  });

  const json = (await response.json()) as unknown;

  if (!response.ok) {
    const errorBody = json as {
      error?: { code?: string; message?: string; details?: Record<string, string[]> };
    };
    throw new ApiError(
      response.status,
      errorBody.error?.code ?? 'UNKNOWN_ERROR',
      errorBody.error?.message ?? 'An error occurred',
      errorBody.error?.details,
    );
  }

  const successBody = json as { data: T };
  return successBody.data;
}

// =============================================================================
// Auth
// =============================================================================

export const authApi = {
  login: (email: string, password: string) =>
    request<{ sessionToken: string; requiresMfa: boolean }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  verifyMfa: (sessionToken: string, totpCode: string) =>
    request<{ accessToken: string; refreshToken: string; expiresIn: number }>('/auth/mfa/verify', {
      method: 'POST',
      body: { sessionToken, totpCode },
    }),

  getProfile: (token: string) =>
    request<{
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      rank: string;
      role: string;
      mfaEnabled: boolean;
      stationId: string | null;
    }>('/auth/me', { token }),

  logout: (token: string) =>
    request<void>('/auth/logout', { method: 'POST', token }),
};

// =============================================================================
// Station Dashboard
// =============================================================================

export const stationsApi = {
  getDashboard: (stationId: string, token: string) =>
    request<{
      station: { id: string; name: string; stationNumber: string };
      apparatus: Array<{
        id: string;
        unitDesignator: string;
        type: string;
        status: string;
        nextInspection: string | null;
      }>;
      personnelOnShift: Array<{
        id: string;
        firstName: string;
        lastName: string;
        rank: string;
        role: string;
      }>;
      activeMemosCount: number;
      assetsRequiringInspectionCount: number;
      currentShiftId: string | null;
    }>(`/stations/${stationId}/dashboard`, { token, revalidate: 30, tags: [`station-${stationId}`] }),
};

// =============================================================================
// Memos
// =============================================================================

export const memosApi = {
  list: (token: string) =>
    request<Array<{
      id: string;
      title: string;
      content: string;
      priority: string;
      isPinned: boolean;
      createdAt: string;
    }>>('/memos', { token, revalidate: 60, tags: ['memos'] }),
};

// =============================================================================
// Assets
// =============================================================================

export const assetsApi = {
  listExpiring: (token: string) =>
    request<Array<{
      id: string;
      name: string;
      type: string;
      status: string;
      nextInspection: string | null;
      nfpaStandard: string | null;
    }>>('/assets/expiring', { token, revalidate: 3600 }),
};
