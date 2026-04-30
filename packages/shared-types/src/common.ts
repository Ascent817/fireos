/**
 * Common types shared across the FireOS platform.
 */

/** Standard API response envelope */
export interface ApiResponse<T> {
  data: T;
  meta?: ResponseMeta;
}

/** Standard API error envelope */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
  meta?: ResponseMeta;
}

export interface ResponseMeta {
  timestamp: string;
  requestId?: string;
}

/** Cursor-based pagination input */
export interface PaginationInput {
  cursor?: string;
  limit?: number;
}

/** Cursor-based pagination output */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
    total?: number;
  };
}

/** Sort direction */
export type SortDirection = 'asc' | 'desc';
