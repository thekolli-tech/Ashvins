import { Module } from '@nestjs/common';
import { CareAlertsModule } from '../care-alerts/care-alerts.module';
import { EscalationSchedulerService } from './escalation-scheduler.service';
import { EscalationService } from './escalation.service';

@Module({
  imports: [CareAlertsModule],
  providers: [EscalationService, EscalationSchedulerService],
  exports: [EscalationService, EscalationSchedulerService],
})
export class NotificationsModule {}
