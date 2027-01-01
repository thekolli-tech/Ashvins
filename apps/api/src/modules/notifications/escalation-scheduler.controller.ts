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
import { Public } from '../auth/decorators';
import { EscalationSchedulerService } from './escalation-scheduler.service';

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Authenticated internal HTTP trigger for scheduled escalation sweeps.
 * - Fails closed (503) if ESCALATION_CRON_SECRET is not configured.
 * - Rejects missing or mismatched credentials (401) using constant-time comparison.
 * - Never accepts unverified candidate PHI in the body or logs patient identifiers.
 */
@ApiTags('internal')
@Controller('internal/escalations')
export class EscalationSchedulerController {
  private readonly logger = new Logger(EscalationSchedulerController.name);

  constructor(private readonly schedulerService: EscalationSchedulerService) {}

  @Public()
  @Post('run')
  @HttpCode(200)
  @ApiOperation({ summary: 'Trigger a privacy-safe escalation sweep (cron-secret authenticated)' })
  async runSweep(
    @Headers('x-cron-secret') cronSecretHeader?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const expected = process.env.ESCALATION_CRON_SECRET?.trim();
    if (!expected) {
      throw new ServiceUnavailableException('Escalation scheduler trigger is not configured.');
    }

    const bearer =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const provided = (cronSecretHeader?.trim() || bearer);

    if (!provided || !secretsMatch(provided, expected)) {
      this.logger.warn('Rejected unauthorized escalation scheduler trigger');
      throw new UnauthorizedException('Invalid scheduler credentials.');
    }

    // Current DB-backed candidate discovery runs under tenant-scoped cron context (M4.5).
    // Safe idempotent sweep returns aggregate non-PHI counts only.
    const summary = await this.schedulerService.processDueEscalations([], new Date());
    this.logger.log(
      `Escalation sweep complete (evaluated=${summary.evaluated}, escalated=${summary.escalated}, dup=${summary.suppressedDuplicate}, failed=${summary.failed})`,
    );
    return {
      ok: true,
      timestamp: new Date().toISOString(),
      summary,
    };
  }
}
