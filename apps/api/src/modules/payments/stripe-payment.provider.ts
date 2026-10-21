import { createHmac, timingSafeEqual } from 'node:crypto';

import type {
  ConfirmResult,
  CreateIntentInput,
  CreateIntentResult,
  PaymentProvider,
  RefundResult,
  WebhookEvent,
} from './payment-provider.js';
import { rawBodyToString } from './payment-provider.js';

// ─────────────────────────────────────────────────────────────────────────────
// SKELETON — StripePaymentProvider
//
// This class is intentionally NOT a working Stripe integration yet:
//   - createIntent / confirm / refund throw until the `stripe` SDK is wired
//     up (see docs/payments.md). Run with PAYMENT_PROVIDER=mock meanwhile.
//   - verifyWebhook / parseEvent ARE fully implemented: Stripe's webhook
//     signature scheme is plain HMAC-SHA256 and the event mapping is pure,
//     so both are real and unit-testable without the SDK or network.
// ─────────────────────────────────────────────────────────────────────────────

export const STRIPE_SKELETON_MESSAGE =
  'Stripe provider is a skeleton — set PAYMENT_PROVIDER=mock or implement with the stripe SDK (see docs/payments.md)';

export interface StripeProviderOptions {
  secretKey?: string;
  webhookSecret?: string;
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  let a: Buffer;
  let b: Buffer;
  try {
    a = Buffer.from(aHex, 'hex');
    b = Buffer.from(bHex, 'hex');
  } catch {
    return false;
  }
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe';
  private readonly secretKey: string;
  private readonly webhookSecret: string;

  constructor(options: StripeProviderOptions = {}) {
    this.secretKey = options.secretKey ?? process.env.STRIPE_SECRET_KEY ?? '';
    this.webhookSecret =
      options.webhookSecret ?? process.env.STRIPE_WEBHOOK_SECRET ?? '';
  }

  async createIntent(
    _input: CreateIntentInput,
  ): Promise<CreateIntentResult> {
    throw new Error(STRIPE_SKELETON_MESSAGE);
  }

  async confirm(
    _providerIntentId: string,
    _paymentMethodToken: string,
  ): Promise<ConfirmResult> {
    // SKELETON: with Stripe, confirmation happens client-side via
    // stripe.confirmPayment(); the server only learns the outcome through
    // webhooks. There is no server-side confirm to perform.
    throw new Error(STRIPE_SKELETON_MESSAGE);
  }

  async refund(
    _providerIntentId: string,
    _amountCents: number,
  ): Promise<RefundResult> {
    throw new Error(STRIPE_SKELETON_MESSAGE);
  }

  /**
   * Real Stripe signature verification:
   *   header:  t=<unix ts>,v1=<hex hmac>[,v1=<hex hmac>...]
   *   signed:  `${t}.${rawBody}` with HMAC-SHA256 keyed by the webhook secret.
   * Any one matching v1 value accepts. (Timestamp tolerance is deliberately
   * not enforced in the skeleton; add a ±5min window with the SDK rollout.)
   */
  verifyWebhook(rawBody: Buffer | string, signature: string): boolean {
    if (!this.webhookSecret || !signature) return false;
    let timestamp: string | undefined;
    const v1Values: string[] = [];
    for (const part of signature.split(',')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      const key = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      if (key === 't') timestamp = value;
      if (key === 'v1') v1Values.push(value);
    }
    if (!timestamp || v1Values.length === 0) return false;
    const signedPayload = `${timestamp}.${rawBodyToString(rawBody)}`;
    const expected = createHmac('sha256', this.webhookSecret)
      .update(signedPayload, 'utf8')
      .digest('hex');
    return v1Values.some((v1) => timingSafeHexEqual(expected, v1));
  }

  /**
   * Map a Stripe event JSON onto the normalised WebhookEvent:
   *   payment_intent.succeeded      → payment.succeeded
   *   payment_intent.payment_failed → payment.failed
   *   charge.refunded               → payment.refunded
   * orderId is read from metadata.orderId (set when the intent is created).
   * Unmapped Stripe event types pass through with their raw type so
   * PaymentsService can record them and no-op.
   */
  parseEvent(rawBody: Buffer | string): WebhookEvent {
    const raw = JSON.parse(rawBodyToString(rawBody)) as {
      id?: string;
      type?: string;
      data?: { object?: Record<string, unknown> };
    };
    const obj = (raw.data?.object ?? {}) as Record<string, unknown>;
    const metadata = (obj.metadata ?? {}) as Record<string, unknown>;

    let type: WebhookEvent['type'];
    switch (raw.type) {
      case 'payment_intent.succeeded':
        type = 'payment.succeeded';
        break;
      case 'payment_intent.payment_failed':
        type = 'payment.failed';
        break;
      case 'charge.refunded':
        type = 'payment.refunded';
        break;
      default:
        // Not one of ours — pass the raw type through; the processing
        // pipeline records the event and ignores it.
        type = raw.type as WebhookEvent['type'];
    }

    const providerIntentId =
      raw.type === 'charge.refunded'
        ? String(obj.payment_intent ?? obj.id ?? '')
        : String(obj.id ?? '');

    const amountCents =
      type === 'payment.refunded'
        ? Number(obj.amount_refunded ?? obj.amount ?? 0)
        : Number(obj.amount_received ?? obj.amount ?? 0);

    return {
      id: String(raw.id ?? ''),
      type,
      providerIntentId,
      orderId: String(metadata.orderId ?? ''),
      amountCents,
    };
  }
}
