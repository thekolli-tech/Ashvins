import { Module } from '@nestjs/common';
import { CareAlertsModule } from '../care-alerts/care-alerts.module';
import { EscalationService } from './escalation.service';

@Module({
  imports: [CareAlertsModule],
  providers: [EscalationService],
  exports: [EscalationService],
})
export class NotificationsModule {}
