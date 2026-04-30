export interface AuditEvent {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  success: boolean;
  timestamp: string;
}

export interface AuditEventFilters {
  actorId?: string;
  resource?: string;
  resourceId?: string;
  action?: string;
  success?: boolean;
  from?: string;
  to?: string;
}
