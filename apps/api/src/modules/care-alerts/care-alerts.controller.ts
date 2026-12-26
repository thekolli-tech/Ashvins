import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { asc, careAlerts } from '@g-health/database';
import type { CareAlertView } from '@g-health/shared-types';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { DatabaseService } from '../database/database.service';

@ApiTags('care-alerts')
@ApiBearerAuth()
@Controller('care-alerts')
export class CareAlertsController {
  constructor(private readonly dbService: DatabaseService) {}

  @Get()
  @ApiOperation({ summary: 'List scheduled care alerts & reminders for Today / offline sync' })
  async listAlerts(@CurrentUser() user: AuthenticatedUser): Promise<CareAlertView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx.select().from(careAlerts).orderBy(asc(careAlerts.scheduledAt));
        return rows.map((row) => ({
          id: row.id,
          patientId: row.patientId,
          alertType: row.alertType as CareAlertView['alertType'],
          referenceId: row.referenceId,
          title: row.title,
          safeMessage: row.safeMessage,
          scheduledAt: row.scheduledAt.toISOString(),
          timezone: row.timezone,
          status: row.status as CareAlertView['status'],
          priority: row.priority as CareAlertView['priority'],
          escalationEnabled: row.escalationEnabled,
        }));
      },
    );
  }
}
