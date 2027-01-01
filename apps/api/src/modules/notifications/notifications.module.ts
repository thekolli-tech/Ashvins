import { Module } from '@nestjs/common';
import { CareAlertsModule } from '../care-alerts/care-alerts.module';
import { EscalationSchedulerController } from './escalation-scheduler.controller';
import { EscalationSchedulerService } from './escalation-scheduler.service';
import { EscalationService } from './escalation.service';

@Module({
  imports: [CareAlertsModule],
  controllers: [EscalationSchedulerController],
  providers: [EscalationService, EscalationSchedulerService],
  exports: [EscalationService, EscalationSchedulerService],
})
export class NotificationsModule {}
