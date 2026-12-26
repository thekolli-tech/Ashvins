import { Module } from '@nestjs/common';
import { CareAlertsController } from './care-alerts.controller';

@Module({
  controllers: [CareAlertsController],
})
export class CareAlertsModule {}
