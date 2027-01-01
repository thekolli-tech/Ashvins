import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RazorpaySandboxAdapter } from './razorpay-sandbox.adapter';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, RazorpaySandboxAdapter],
  exports: [PaymentsService, RazorpaySandboxAdapter],
})
export class PaymentsModule {}
