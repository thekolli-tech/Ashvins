import { ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface RazorpayOrderResult {
  gatewayOrderRef: string;
  amountMinor: number;
  currency: string;
  mode: 'sandbox';
}

/**
 * Razorpay sandbox adapter.
 * Strictly fails closed when credentials are missing and refuses live charges
 * unless explicit owner approval (RAZORPAY_LIVE_APPROVED=true) is configured.
 */
@Injectable()
export class RazorpaySandboxAdapter {
  isConfigured(): boolean {
    return Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() &&
        process.env.RAZORPAY_KEY_SECRET?.trim() &&
        process.env.RAZORPAY_WEBHOOK_SECRET?.trim(),
    );
  }

  getWebhookSecret(): string {
    return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? '';
  }

  assertSandboxOnly(): void {
    const mode = (process.env.RAZORPAY_MODE ?? 'sandbox').trim().toLowerCase();
    if (mode === 'live' && process.env.RAZORPAY_LIVE_APPROVED !== 'true') {
      throw new ForbiddenException(
        'Live payment collection is disabled pending explicit owner approval.',
      );
    }
  }

  async createSandboxOrder(params: {
    amountMinor: number;
    currency: string;
    receipt: string;
  }): Promise<RazorpayOrderResult> {
    this.assertSandboxOnly();
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Payment gateway is not configured (RAZORPAY_* sandbox env vars missing).',
      );
    }

    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID!.trim()}:${process.env.RAZORPAY_KEY_SECRET!.trim()}`,
    ).toString('base64');

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.amountMinor,
        currency: params.currency,
        receipt: params.receipt,
      }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableException(`Payment gateway order creation failed (${res.status}).`);
    }

    const json = (await res.json()) as { id?: string; amount?: number; currency?: string };
    if (!json.id) {
      throw new ServiceUnavailableException('Payment gateway returned an invalid order response.');
    }

    return {
      gatewayOrderRef: json.id,
      amountMinor: Number(json.amount ?? params.amountMinor),
      currency: json.currency ?? params.currency,
      mode: 'sandbox',
    };
  }
}
