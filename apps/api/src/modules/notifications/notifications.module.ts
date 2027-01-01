import { Module } from '@nestjs/common';
import { CareAlertsModule } from '../care-alerts/care-alerts.module';
import { EscalationSchedulerController } from './escalation-scheduler.controller';
import { EscalationSchedulerService } from './escalation-scheduler.service';
import { EscalationService } from './escalation.service';
import { NotificationCentreController } from './notification-centre.controller';
import { NotificationCentreService } from './notification-centre.service';
import { NotificationOutboxService } from './notification-outbox.service';

@Module({
  imports: [CareAlertsModule],
  controllers: [EscalationSchedulerController, NotificationCentreController],
  providers: [
    EscalationService,
    EscalationSchedulerService,
    NotificationOutboxService,
    NotificationCentreService,
  ],
  exports: [
    EscalationService,
    EscalationSchedulerService,
    NotificationOutboxService,
    NotificationCentreService,
  ],
})
export class NotificationsModule {}
