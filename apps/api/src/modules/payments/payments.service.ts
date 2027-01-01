import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { sql } from '@g-health/database';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import {
  assertValidSubscriptionTransition,
  isGracePeriodExpired,
  validateRefundRequest,
  verifyWebhookSignature,
  type SubscriptionStatus,
} from './payment-security';
import {
  calculateGstBreakdown,
  DEFAULT_GST_RATE_PCT,
  PARTNER_PRICING_CATEGORIES,
  type PartnerPricingCategory,
} from './partner-pricing';
import { RazorpaySandboxAdapter } from './razorpay-sandbox.adapter';

export interface PricingPlanView {
  id: string;
  planCode: string;
  name: string;
  description: string | null;
  billingInterval: string;
  currency: string;
  amountMinor: number;
  trialDays: number;
  entitlements: Record<string, unknown>;
  isActive: boolean;
}

export interface SubscriptionView {
  id: string;
  userId: string;
  planId: string;
  planCode: string | null;
  gatewayProvider: string;
  gatewaySubscriptionRef: string | null;
  status: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  gracePeriodEnd: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function getRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray((result as { rows: unknown[] }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

function toIso(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  return v instanceof Date ? v.toISOString() : String(v);
}

interface RawPlanRow {
  id: string;
  plan_code: string;
  name: string;
  description: string | null;
  billing_interval: string;
  currency: string;
  amount_minor: number;
  trial_days: number;
  entitlements: Record<string, unknown> | null;
  is_active: boolean;
}

interface RawSubRow {
  id: string;
  user_id: string;
  plan_id: string;
  plan_code?: string | null;
  gateway_provider: string;
  gateway_subscription_ref: string | null;
  status: string;
  current_period_start: Date | string | null;
  current_period_end: Date | string | null;
  grace_period_end: Date | string | null;
  cancelled_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface RawPaymentEventRow {
  id: string;
  user_id: string | null;
  subscription_id: string | null;
  amount_minor: number;
  currency: string;
}

interface RawRefundRow {
  id: string;
  user_id: string;
  payment_event_id: string;
  requested_amount_minor: number;
  currency: string;
  reason: string;
  status: string;
  approved_by: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function toPlanView(r: RawPlanRow): PricingPlanView {
  return {
    id: r.id,
    planCode: r.plan_code,
    name: r.name,
    description: r.description,
    billingInterval: r.billing_interval,
    currency: r.currency,
    amountMinor: Number(r.amount_minor),
    trialDays: Number(r.trial_days),
    entitlements: r.entitlements ?? {},
    isActive: Boolean(r.is_active),
  };
}

function toSubView(r: RawSubRow): SubscriptionView {
  return {
    id: r.id,
    userId: r.user_id,
    planId: r.plan_id,
    planCode: r.plan_code ?? null,
    gatewayProvider: r.gateway_provider,
    gatewaySubscriptionRef: r.gateway_subscription_ref,
    status: r.status as SubscriptionStatus,
    currentPeriodStart: toIso(r.current_period_start),
    currentPeriodEnd: toIso(r.current_period_end),
    gracePeriodEnd: toIso(r.grace_period_end),
    cancelledAt: toIso(r.cancelled_at),
    createdAt: toIso(r.created_at) ?? '',
    updatedAt: toIso(r.updated_at) ?? '',
  };
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly razorpay: RazorpaySandboxAdapter,
  ) {}

  getGatewayStatus(): { configured: boolean; mode: 'sandbox'; livePaymentsEnabled: false } {
    return {
      configured: this.razorpay.isConfigured(),
      mode: 'sandbox',
      livePaymentsEnabled: false,
    };
  }

  async listActivePlans(): Promise<PricingPlanView[]> {
    const db = this.dbService.getClient();
    const res = await db.execute(
      sql`SELECT * FROM pricing_plans WHERE is_active = true ORDER BY amount_minor ASC`,
    );
    return getRows<RawPlanRow>(res).map(toPlanView);
  }

  /**
   * Read-only public partner pricing catalog displaying INR base prices, separate GST
   * breakdown, 7-day free trial, and exact inactive/payment-pending status.
   */
  async listPartnerPricingCatalog(partnerCategory?: PartnerPricingCategory) {
    const db = this.dbService.getClient();
    const res = await db.execute(
      sql`
        SELECT * FROM pricing_plans
        WHERE plan_code IN (
          'pharmacy-monthly','pharmacy-annual',
          'clinic-monthly','clinic-annual',
          'lab-monthly','lab-annual',
          'hospital-monthly','hospital-annual'
        )
        ORDER BY amount_minor ASC, plan_code ASC
      `,
    );
    const plans = getRows<RawPlanRow>(res)
      .map((r) => {
        const view = toPlanView(r);
        const category = String(view.entitlements.partnerCategory ?? '');
        const gst = calculateGstBreakdown(
          view.amountMinor,
          typeof view.entitlements.gstRatePct === 'number'
            ? view.entitlements.gstRatePct
            : DEFAULT_GST_RATE_PCT,
        );
        return {
          ...view,
          partnerCategory: category,
          gst,
          annualSavingsMinor:
            typeof view.entitlements.annualSavingsMinor === 'number'
              ? view.entitlements.annualSavingsMinor
              : 0,
          features: Array.isArray(view.entitlements.features)
            ? (view.entitlements.features as string[])
            : [],
        };
      })
      .filter((p) => !partnerCategory || p.partnerCategory === partnerCategory);

    return {
      currency: 'INR' as const,
      gstIncluded: false as const,
      livePaymentsEnabled: false as const,
      categories: PARTNER_PRICING_CATEGORIES,
      plans,
    };
  }

  async getMySubscription(user: AuthenticatedUser): Promise<SubscriptionView | null> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const res = await tx.execute(
          sql`
            SELECT s.*, p.plan_code
            FROM subscriptions s
            LEFT JOIN pricing_plans p ON p.id = s.plan_id
            WHERE s.user_id = ${user.id}::uuid
            ORDER BY s.created_at DESC
            LIMIT 1
          `,
        );
        const row = getRows<RawSubRow>(res)[0];
        return row ? toSubView(row) : null;
      },
    );
  }

  async getMyEntitlements(user: AuthenticatedUser): Promise<{
    tier: 'free' | 'paid';
    subscriptionStatus: SubscriptionStatus | 'NONE';
    entitlements: Record<string, unknown>;
  }> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const res = await tx.execute(
          sql`
            SELECT s.status, s.grace_period_end, p.entitlements
            FROM subscriptions s
            INNER JOIN pricing_plans p ON p.id = s.plan_id
            WHERE s.user_id = ${user.id}::uuid
            ORDER BY s.created_at DESC
            LIMIT 1
          `,
        );
        const row = getRows<{
          status: SubscriptionStatus;
          grace_period_end: Date | null;
          entitlements: Record<string, unknown> | null;
        }>(res)[0];
        if (!row) {
          return { tier: 'free', subscriptionStatus: 'NONE', entitlements: {} };
        }
        const activePaid =
          row.status === 'ACTIVE' ||
          (row.status === 'PAST_DUE' && !isGracePeriodExpired(row.grace_period_end));
        return {
          tier: activePaid ? 'paid' : 'free',
          subscriptionStatus: row.status,
          entitlements: activePaid ? (row.entitlements ?? {}) : {},
        };
      },
    );
  }

  async createSubscriptionCheckout(
    user: AuthenticatedUser,
    planCode: string,
  ): Promise<{ subscription: SubscriptionView; gatewayOrderRef: string; mode: 'sandbox' }> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const planRes = await tx.execute(
          sql`SELECT * FROM pricing_plans WHERE plan_code = ${planCode} LIMIT 1`,
        );
        const plan = getRows<RawPlanRow>(planRes)[0];
        if (!plan) {
          throw new NotFoundException('Pricing plan not found.');
        }
        if (!plan.is_active) {
          throw new ConflictException(
            'This pricing plan is not active pending owner commercial approval.',
          );
        }

        const order = await this.razorpay.createSandboxOrder({
          amountMinor: Number(plan.amount_minor),
          currency: plan.currency,
          receipt: `sub_${user.id.slice(0, 8)}_${Date.now()}`,
        });

        const insRes = await tx.execute(
          sql`
            INSERT INTO subscriptions (
              user_id, plan_id, gateway_provider, gateway_subscription_ref, status
            ) VALUES (
              ${user.id}::uuid,
              ${plan.id}::uuid,
              'razorpay',
              ${order.gatewayOrderRef},
              'PENDING_PAYMENT'
            )
            RETURNING *
          `,
        );
        const created = getRows<RawSubRow>(insRes)[0];
        if (!created) throw new Error('Failed to create subscription checkout record.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'SUBSCRIPTION_CHECKOUT_CREATED',
          resourceType: 'subscription',
          resourceId: created.id,
          metadata: { planCode, gatewayOrderRef: order.gatewayOrderRef, mode: 'sandbox' },
        });

        return {
          subscription: toSubView({ ...created, plan_code: plan.plan_code }),
          gatewayOrderRef: order.gatewayOrderRef,
          mode: 'sandbox',
        };
      },
    );
  }

  async handleWebhook(params: {
    rawBody: string | Buffer;
    signature: string;
    provider: string;
    eventId: string;
    eventType: string;
    amountMinor: number;
    currency: string;
    subscriptionId?: string;
    targetStatus?: SubscriptionStatus;
  }): Promise<{ processed: boolean; duplicate: boolean }> {
    const secret = this.razorpay.getWebhookSecret();
    const valid = verifyWebhookSignature({
      rawBody: params.rawBody,
      providedSignature: params.signature,
      webhookSecret: secret,
    });
    if (!valid) {
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    const db = this.dbService.getClient();
    return db.transaction(async (tx) => {
      // System-level webhook event insert requires ADMIN-scoped transaction context
      await tx.execute(sql`SELECT set_config('app.user_roles', 'ADMIN', true)`);

      const existingRes = await tx.execute(
        sql`SELECT id FROM payment_events WHERE provider = ${params.provider} AND event_id = ${params.eventId} LIMIT 1`,
      );
      if (getRows<{ id: string }>(existingRes).length > 0) {
        return { processed: false, duplicate: true };
      }

      if (params.subscriptionId && params.targetStatus) {
        const subRes = await tx.execute(
          sql`SELECT status FROM subscriptions WHERE id = ${params.subscriptionId}::uuid LIMIT 1 FOR UPDATE`,
        );
        const sub = getRows<{ status: SubscriptionStatus }>(subRes)[0];
        if (sub) {
          assertValidSubscriptionTransition(sub.status, params.targetStatus);
          await tx.execute(
            sql`
              UPDATE subscriptions
              SET status = ${params.targetStatus},
                  cancelled_at = ${params.targetStatus === 'CANCELLED' ? sql`now()` : sql`cancelled_at`},
                  updated_at = now()
              WHERE id = ${params.subscriptionId}::uuid
            `,
          );
        }
      }

      await tx.execute(
        sql`
          INSERT INTO payment_events (
            provider, event_id, event_type, subscription_id, amount_minor, currency,
            processing_status, processed_at
          ) VALUES (
            ${params.provider},
            ${params.eventId},
            ${params.eventType},
            ${params.subscriptionId ?? null}::uuid,
            ${Math.max(0, Math.floor(params.amountMinor))},
            ${params.currency},
            'processed',
            now()
          )
          ON CONFLICT (provider, event_id) DO NOTHING
        `,
      );

      return { processed: true, duplicate: false };
    });
  }

  async createRefundRequest(
    user: AuthenticatedUser,
    input: {
      paymentEventId: string;
      idempotencyKey: string;
      requestedAmountMinor: number;
      reason: string;
    },
  ) {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const evRes = await tx.execute(
          sql`SELECT id, user_id, subscription_id, amount_minor, currency FROM payment_events WHERE id = ${input.paymentEventId}::uuid LIMIT 1`,
        );
        const ev = getRows<RawPaymentEventRow>(evRes)[0];
        if (!ev) {
          throw new NotFoundException('Payment event not found.');
        }

        const sumRes = await tx.execute(
          sql`
            SELECT COALESCE(SUM(requested_amount_minor), 0)::int AS total
            FROM refund_requests
            WHERE payment_event_id = ${ev.id}::uuid
              AND status IN ('PENDING', 'APPROVED', 'PROCESSED')
          `,
        );
        const alreadyRefundedMinor = Number(getRows<{ total: number }>(sumRes)[0]?.total ?? 0);

        validateRefundRequest({
          paidAmountMinor: Number(ev.amount_minor),
          alreadyRefundedMinor,
          requestedAmountMinor: input.requestedAmountMinor,
          reason: input.reason,
        });

        const insRes = await tx.execute(
          sql`
            INSERT INTO refund_requests (
              user_id, payment_event_id, idempotency_key, requested_amount_minor,
              currency, reason, status
            ) VALUES (
              ${user.id}::uuid,
              ${ev.id}::uuid,
              ${input.idempotencyKey},
              ${input.requestedAmountMinor},
              ${ev.currency},
              ${input.reason},
              'PENDING'
            )
            ON CONFLICT (user_id, idempotency_key) DO NOTHING
            RETURNING *
          `,
        );
        const row = getRows<RawRefundRow>(insRes)[0];
        if (!row) {
          throw new ConflictException('Refund request with this idempotency key already exists.');
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'REFUND_REQUEST_CREATED',
          resourceType: 'refund_request',
          resourceId: row.id,
          metadata: { amountMinor: input.requestedAmountMinor, currency: ev.currency },
        });

        return {
          id: row.id,
          status: row.status,
          requestedAmountMinor: Number(row.requested_amount_minor),
          currency: row.currency,
          reason: row.reason,
          createdAt: toIso(row.created_at),
        };
      },
    );
  }

  async listAllSubscriptionsForAdmin(adminUser: AuthenticatedUser): Promise<SubscriptionView[]> {
    if (!adminUser.roles.includes('ADMIN')) {
      throw new ForbiddenException('ADMIN role required.');
    }
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const res = await tx.execute(
          sql`
            SELECT s.*, p.plan_code
            FROM subscriptions s
            LEFT JOIN pricing_plans p ON p.id = s.plan_id
            ORDER BY s.created_at DESC
            LIMIT 100
          `,
        );
        return getRows<RawSubRow>(res).map(toSubView);
      },
    );
  }

  async reviewRefundRequest(
    adminUser: AuthenticatedUser,
    refundId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    if (!adminUser.roles.includes('ADMIN')) {
      throw new ForbiddenException('ADMIN role required.');
    }
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      throw new BadRequestException('Decision must be APPROVED or REJECTED.');
    }
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const updRes = await tx.execute(
          sql`
            UPDATE refund_requests
            SET status = ${decision},
                approved_by = ${adminUser.id}::uuid,
                updated_at = now()
            WHERE id = ${refundId}::uuid AND status = 'PENDING'
            RETURNING *
          `,
        );
        const updated = getRows<RawRefundRow>(updRes)[0];
        if (!updated) {
          throw new NotFoundException('Pending refund request not found.');
        }

        await this.auditService.recordEvent(tx, {
          actorId: adminUser.id,
          action: 'REFUND_REQUEST_REVIEWED',
          resourceType: 'refund_request',
          resourceId: updated.id,
          metadata: { decision, amountMinor: Number(updated.requested_amount_minor) },
        });

        return {
          id: updated.id,
          status: updated.status,
          approvedBy: updated.approved_by,
          updatedAt: toIso(updated.updated_at),
        };
      },
    );
  }
}
