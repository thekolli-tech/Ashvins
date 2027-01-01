import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { PARTNER_PRICING_CATEGORIES, type PartnerPricingCategory } from './partner-pricing';
import { SUBSCRIPTION_STATUSES, type SubscriptionStatus } from './payment-security';
import { PaymentsService } from './payments.service';

const checkoutSchema = z
  .object({
    planCode: z.string().trim().min(2).max(64),
  })
  .strict();

const refundRequestSchema = z
  .object({
    paymentEventId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(4).max(128),
    requestedAmountMinor: z.number().int().min(1),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

const reviewRefundSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
  })
  .strict();

const webhookPayloadSchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  eventType: z.string().trim().min(1).max(80),
  amountMinor: z.number().int().min(0).default(0),
  currency: z.string().trim().min(3).max(8).default('INR'),
  subscriptionId: z.string().uuid().optional(),
  targetStatus: z.enum(SUBSCRIPTION_STATUSES).optional(),
});

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Payment gateway readiness status (no secrets exposed)' })
  getStatus() {
    return this.paymentsService.getGatewayStatus();
  }

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'List owner-approved active pricing plans (empty while inactive)' })
  listPlans() {
    return this.paymentsService.listActivePlans();
  }

  @Public()
  @Get('partner-catalog')
  @ApiOperation({ summary: 'Read-only partner pricing catalog (INR, GST separate, 7-day trial, inactive)' })
  listPartnerCatalog(@Query('partnerCategory') partnerCategory?: string) {
    const valid =
      partnerCategory &&
      (PARTNER_PRICING_CATEGORIES as readonly string[]).includes(partnerCategory)
        ? (partnerCategory as PartnerPricingCategory)
        : undefined;
    if (partnerCategory && !valid) {
      throw new BadRequestException(
        `Invalid partnerCategory. Allowed: ${PARTNER_PRICING_CATEGORIES.join(', ')}.`,
      );
    }
    return this.paymentsService.listPartnerPricingCatalog(valid);
  }

  @ApiBearerAuth()
  @Get('subscription')
  @ApiOperation({ summary: 'Get the authenticated user current subscription' })
  getMySubscription(@CurrentUser() user: AuthenticatedUser) {
    return this.paymentsService.getMySubscription(user);
  }

  @ApiBearerAuth()
  @Get('entitlements')
  @ApiOperation({ summary: 'Get backend-enforced subscription entitlements' })
  getMyEntitlements(@CurrentUser() user: AuthenticatedUser) {
    return this.paymentsService.getMyEntitlements(user);
  }

  @ApiBearerAuth()
  @Post('checkout')
  @ApiOperation({ summary: 'Create a sandbox subscription checkout (rejects inactive plans)' })
  checkout(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = checkoutSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.paymentsService.createSubscriptionCheckout(user, parsed.data.planCode);
  }

  @Public()
  @Post('webhooks/razorpay')
  @ApiOperation({ summary: 'Razorpay webhook receiver (HMAC-SHA256 verified, replay-protected)' })
  handleRazorpayWebhook(
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Req() req: { rawBody?: Buffer },
    @Body() rawBody: unknown,
  ) {
    const parsed = webhookPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException('Invalid webhook payload.');
    }
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(rawBody));
    return this.paymentsService.handleWebhook({
      rawBody: raw,
      signature: signature ?? '',
      provider: 'razorpay',
      eventId: parsed.data.eventId,
      eventType: parsed.data.eventType,
      amountMinor: parsed.data.amountMinor,
      currency: parsed.data.currency,
      subscriptionId: parsed.data.subscriptionId,
      targetStatus: parsed.data.targetStatus as SubscriptionStatus | undefined,
    });
  }

  @ApiBearerAuth()
  @Post('refunds')
  @ApiOperation({ summary: 'Submit a bounded, idempotent refund request' })
  createRefund(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = refundRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.paymentsService.createRefundRequest(user, parsed.data);
  }

  @ApiBearerAuth()
  @Roles('ADMIN')
  @Get('admin/subscriptions')
  @ApiOperation({ summary: 'List subscriptions for ADMIN oversight' })
  listAdminSubscriptions(@CurrentUser() adminUser: AuthenticatedUser) {
    return this.paymentsService.listAllSubscriptionsForAdmin(adminUser);
  }

  @ApiBearerAuth()
  @Roles('ADMIN')
  @Patch('admin/refunds/:refundId')
  @ApiOperation({ summary: 'Approve or reject a pending refund request (ADMIN only, audited)' })
  reviewRefund(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = reviewRefundSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException('Decision must be APPROVED or REJECTED.');
    }
    return this.paymentsService.reviewRefundRequest(adminUser, refundId, parsed.data.decision);
  }
}
