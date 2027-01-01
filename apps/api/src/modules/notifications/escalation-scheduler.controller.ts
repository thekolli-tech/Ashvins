import { timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { Public } from '../auth/decorators';
import { EscalationWorkerService } from './escalation-worker.service';

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Authenticated internal HTTP trigger for the connected M4.5 escalation pipeline.
 * - Fails closed (503) if ESCALATION_CRON_SECRET or ESCALATION_WORKER_USER_ID is unset.
 * - Rejects missing or mismatched credentials (401) using constant-time comparison.
 * - Runs bounded batch sweeps via EscalationWorkerService.runConnectedSweep().
 * - Never logs credentials, tokens, or PHI.
 */
@ApiTags('internal')
@Controller('internal/escalations')
export class EscalationSchedulerController {
  private readonly logger = new Logger(EscalationSchedulerController.name);

  constructor(private readonly workerService: EscalationWorkerService) {}

  @Public()
  @Post('run')
  @HttpCode(200)
  @ApiOperation({ summary: 'Trigger the connected escalation & delivery sweep (cron-secret authenticated)' })
  async runSweep(
    @Headers('x-cron-secret') cronSecretHeader?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const expected = process.env.ESCALATION_CRON_SECRET?.trim();
    const workerUserId = process.env.ESCALATION_WORKER_USER_ID?.trim();
    if (!expected || !workerUserId) {
      throw new ServiceUnavailableException('Escalation scheduler trigger is not configured.');
    }

    const bearer =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const provided = cronSecretHeader?.trim() || bearer;

    if (!provided || !secretsMatch(provided, expected)) {
      this.logger.warn('Rejected unauthorized escalation scheduler trigger');
      throw new UnauthorizedException('Invalid scheduler credentials.');
    }

    const workerActor: AuthenticatedUser = {
      id: workerUserId,
      firebaseUid: 'internal-escalation-worker',
      fullName: 'Internal Escalation Worker',
      phone: '',
      email: null,
      status: 'active',
      roles: ['ESCALATION_WORKER'],
      onboardingCompleted: true,
      patientProfileId: null,
    };

    const summary = await this.workerService.runConnectedSweep(workerActor, new Date(), 25);
    this.logger.log(
      `Escalation sweep complete (discovered=${summary.discoveredAlerts}, queued=${summary.queuedDeliveries}, dup=${summary.duplicateDeliveries}, inApp=${summary.inAppCreated}, sent=${summary.delivery.sent}, retried=${summary.delivery.retried}, failed=${summary.delivery.failed})`,
    );
    return {
      ok: true,
      timestamp: new Date().toISOString(),
      summary,
    };
  }
}
