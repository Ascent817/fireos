import { SetMetadata } from '@nestjs/common';

export const AUDIT_ACTION_KEY = 'auditAction';
export const AUDIT_RESOURCE_KEY = 'auditResource';

/**
 * Annotates a controller method with the audit action label and resource name.
 * Used by AuditInterceptor to record meaningful action names.
 *
 * @param action   Dot-notation action string e.g. "auth.login", "voicelog.create"
 * @param resource Model name e.g. "User", "VoiceLog", "Asset"
 *
 * @example
 * @AuditAction('voicelog.create', 'VoiceLog')
 * @Post()
 * createVoiceLog() { ... }
 */
export const AuditAction = (action: string, resource: string) => {
  return (target: object, key: string | symbol, descriptor: PropertyDescriptor) => {
    SetMetadata(AUDIT_ACTION_KEY, action)(target, key, descriptor);
    SetMetadata(AUDIT_RESOURCE_KEY, resource)(target, key, descriptor);
    return descriptor;
  };
};
