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

export const DEFAULT_MOCK_WEBHOOK_SECRET = 'dev-mock-webhook-secret';

export function getMockWebhookSecret(): string {
  return process.env.MOCK_WEBHOOK_SECRET ?? DEFAULT_MOCK_WEBHOOK_SECRET;
}

/**
 * HMAC-SHA256 hex signature of `payload` under the mock webhook secret.
 * Exported for tests / smoke scripts that need to forge a *valid* webhook.
 */
export function sign(
  payload: string,
  secret: string = getMockWebhookSecret(),
): string {
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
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

/** Keep an idempotency key safe to embed in an intent id. */
export function sanitizeIdempotencyKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, '_');
}

interface StoredIntent {
  orderId: string;
  amountCents: number;
  currency: string;
}

/**
 * Deterministic in-process payment provider (PAYMENT_PROVIDER=mock).
 *
 * Token → outcome mapping (checked in this order):
 *   contains '9995' or === 'tok_insufficient' → failed / insufficient_funds
 *   contains '0002' or === 'tok_decline'      → failed / card_declined
 *   contains '4242' or === 'tok_success'      → succeeded
 *   starts with 'tok_'                        → succeeded
 *   anything else                             → failed / card_declined
 *
 * Intents are remembered in-memory so confirm() can build a complete
 * WebhookEvent (orderId / amountCents). PaymentsService never trusts the
 * event's amount for state changes — it re-reads the Payment row by
 * providerIntentId — so a lost in-memory entry degrades gracefully.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';
  private readonly secret: string;
  private readonly intents = new Map<string, StoredIntent>();

  constructor(secret: string = getMockWebhookSecret()) {
    this.secret = secret;
  }

  /** Instance convenience wrapper around the exported `sign` helper. */
  sign(payload: string): string {
    return sign(payload, this.secret);
  }

  async createIntent(
    input: CreateIntentInput,
  ): Promise<CreateIntentResult> {
    // Unique per intent because the checkout idempotency key is unique per
    // checkout attempt; re-calling with the same key returns the same id
    // (and refreshes the stored amount) — i.e. creation is idempotent.
    const providerIntentId = `mock_pi_${sanitizeIdempotencyKey(input.idempotencyKey)}`;
    this.intents.set(providerIntentId, {
      orderId: input.orderId,
      amountCents: input.amountCents,
      currency: input.currency,
    });
    return { providerIntentId, status: 'requires_confirmation' };
  }

  async confirm(
    providerIntentId: string,
    paymentMethodToken: string,
  ): Promise<ConfirmResult> {
    const token = paymentMethodToken ?? '';
    let status: 'succeeded' | 'failed';
    let failureCode: string | undefined;

    if (token.includes('9995') || token === 'tok_insufficient') {
      status = 'failed';
      failureCode = 'insufficient_funds';
    } else if (token.includes('0002') || token === 'tok_decline') {
      status = 'failed';
      failureCode = 'card_declined';
    } else if (
      token.includes('4242') ||
      token === 'tok_success' ||
      token.startsWith('tok_')
    ) {
      status = 'succeeded';
    } else {
      status = 'failed';
      failureCode = 'card_declined';
    }

    const stored = this.intents.get(providerIntentId);
    const event: WebhookEvent = {
      id: `mock_evt_${providerIntentId}_${status}`,
      type: status === 'succeeded' ? 'payment.succeeded' : 'payment.failed',
      providerIntentId,
      orderId: stored?.orderId ?? '',
      amountCents: stored?.amountCents ?? 0,
      ...(failureCode ? { failureCode } : {}),
    };
    return failureCode ? { status, failureCode, event } : { status, event };
  }

  async refund(
    providerIntentId: string,
    _amountCents: number,
  ): Promise<RefundResult> {
    return { status: 'succeeded', refundId: `mock_re_${providerIntentId}` };
  }

  /** Normalised payment.refunded event for a refund issued via refund(). */
  buildRefundEvent(
    providerIntentId: string,
    orderId: string,
    amountCents: number,
  ): WebhookEvent {
    return {
      id: `mock_evt_${providerIntentId}_refunded`,
      type: 'payment.refunded',
      providerIntentId,
      orderId,
      amountCents,
    };
  }

  verifyWebhook(rawBody: Buffer | string, signature: string): boolean {
    if (!signature) return false;
    const candidate = signature.trim().replace(/^sha256=/, '');
    const expected = sign(rawBodyToString(rawBody), this.secret);
    return timingSafeHexEqual(expected, candidate);
  }

  parseEvent(rawBody: Buffer | string): WebhookEvent {
    const parsed = JSON.parse(rawBodyToString(rawBody)) as Partial<WebhookEvent>;
    return {
      id: String(parsed.id ?? ''),
      type: parsed.type as WebhookEvent['type'],
      providerIntentId: String(parsed.providerIntentId ?? ''),
      orderId: String(parsed.orderId ?? ''),
      amountCents: Number(parsed.amountCents ?? 0),
      ...(parsed.failureCode ? { failureCode: String(parsed.failureCode) } : {}),
    };
  }
}
