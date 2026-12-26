import { Module } from '@nestjs/common';
import { GuardianCareService } from './guardian-care.service';
import { GuardiansController } from './guardians.controller';
import { GuardiansService } from './guardians.service';

@Module({
  controllers: [GuardiansController],
  providers: [GuardiansService, GuardianCareService],
  exports: [GuardiansService, GuardianCareService],
})
export class GuardiansModule {}
