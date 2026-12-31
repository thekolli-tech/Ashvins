import { Injectable, Logger } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import {
  DEFAULT_ESCALATION_CONFIG,
  EscalationService,
  shouldEscalate,
  type EscalationThresholdConfig,
} from './escalation.service';

export interface DueEscalationCandidate {
  actor: AuthenticatedUser;
  patientId: string;
  alertId: string;
  recipientId: string;
  scheduledAt: Date;
  kind: 'missed_reminder' | 'missed_checkin';
  escalationEnabled: boolean;
}

export interface EscalationBatchSummary {
  evaluated: number;
  escalated: number;
  suppressedDuplicate: number;
  skippedNotDue: number;
  failed: number;
}

/**
 * Evaluates due care alerts & check-ins against configurable thresholds and
 * dispatches lock-screen-safe escalation notifications idempotently.
 * Designed to be invoked by an external cron trigger or background scheduler.
 */
@Injectable()
export class EscalationSchedulerService {
  private readonly logger = new Logger(EscalationSchedulerService.name);

  constructor(private readonly escalationService: EscalationService) {}

  async processDueEscalations(
    candidates: DueEscalationCandidate[],
    now = new Date(),
    config: EscalationThresholdConfig = DEFAULT_ESCALATION_CONFIG,
  ): Promise<EscalationBatchSummary> {
    const summary: EscalationBatchSummary = {
      evaluated: candidates.length,
      escalated: 0,
      suppressedDuplicate: 0,
      skippedNotDue: 0,
      failed: 0,
    };

    for (const item of candidates) {
      const thresholdMinutes =
        item.kind === 'missed_checkin'
          ? config.missedCheckinThresholdMinutes
          : config.missedReminderThresholdMinutes;

      if (
        !shouldEscalate({
          scheduledAt: item.scheduledAt,
          now,
          thresholdMinutes,
          enabled: config.enabled && item.escalationEnabled,
        })
      ) {
        summary.skippedNotDue += 1;
        continue;
      }

      try {
        const res = await this.escalationService.recordEscalationDelivery(item.actor, {
          patientId: item.patientId,
          alertId: item.alertId,
          recipientId: item.recipientId,
          channel: 'push',
        });
        if (res.duplicate) {
          summary.suppressedDuplicate += 1;
        } else if (res.delivered) {
          summary.escalated += 1;
        }
      } catch (err: unknown) {
        summary.failed += 1;
        const msg = err instanceof Error ? err.name : 'UnknownError';
        this.logger.warn(`Escalation batch item failed (error=${msg})`);
      }
    }

    return summary;
  }
}
