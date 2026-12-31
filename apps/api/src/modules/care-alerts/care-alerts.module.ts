import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CareAlertsController } from './care-alerts.controller';
import { CareAlertsService } from './care-alerts.service';

@Module({
  imports: [AuthModule],
  controllers: [CareAlertsController],
  providers: [CareAlertsService],
  exports: [CareAlertsService],
})
export class CareAlertsModule {}
