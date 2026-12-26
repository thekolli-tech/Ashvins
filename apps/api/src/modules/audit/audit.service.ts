import { Injectable } from '@nestjs/common';
import { auditEvents, consentEvents } from '@g-health/database';
import type { DbTransaction } from '../database/database.service';

export interface AuditEventInput {
  actorId: string;
  patientId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'otp',
  'token',
  'idToken',
  'authorization',
  'password',
  'privateKey',
  'secret',
  'pushToken',
]);

function sanitizeMetadata(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (REDACTED_KEYS.has(k)) {
      clean[k] = '[REDACTED]';
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

@Injectable()
export class AuditService {
  /**
   * Writes an immutable audit event within the caller's RLS transaction.
   * Throws on failure so protected security-sensitive mutations fail closed.
   */
  async recordEvent(tx: DbTransaction, input: AuditEventInput): Promise<void> {
    await tx.insert(auditEvents).values({
      actorId: input.actorId,
      patientId: input.patientId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      metadata: sanitizeMetadata(input.metadata),
    });
  }

  async recordConsentEvent(
    tx: DbTransaction,
    input: {
      consentId: string;
      actorId: string;
      action: 'granted' | 'revoked' | 'expired' | 'updated';
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    await tx.insert(consentEvents).values({
      consentId: input.consentId,
      actorId: input.actorId,
      action: input.action,
      metadata: sanitizeMetadata(input.metadata),
    });
  }
}
