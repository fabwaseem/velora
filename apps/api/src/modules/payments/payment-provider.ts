/**
 * Payment provider abstraction.
 *
 * The checkout / orders code only ever talks to this interface, never to a
 * concrete gateway. Raw card data NEVER flows through here — callers pass an
 * opaque `paymentMethodToken` produced by the gateway's client SDK (or, for
 * the mock provider, a deterministic test token).
 *
 * Money is always integer cents.
 */

export type WebhookEventType =
  | 'payment.succeeded'
  | 'payment.failed'
  | 'payment.refunded';

/** Normalised provider event, independent of the gateway's wire format. */
export interface WebhookEvent {
  /** Provider-scoped unique event id (drives webhook idempotency). */
  id: string;
  type: WebhookEventType;
  providerIntentId: string;
  orderId: string;
  amountCents: number;
  /** Set on payment.failed events when the provider reports a reason. */
  failureCode?: string;
}

export interface CreateIntentInput {
  orderId: string;
  amountCents: number;
  currency: string;
  idempotencyKey: string;
}

export interface CreateIntentResult {
  providerIntentId: string;
  status: 'requires_confirmation';
}

export interface ConfirmResult {
  status: 'succeeded' | 'failed';
  failureCode?: string;
  /** The normalised event a successful/failed confirm implies — fed through
   *  the exact same idempotent pipeline as a real webhook. */
  event: WebhookEvent;
}

export interface RefundResult {
  status: 'succeeded';
  refundId: string;
}

export interface PaymentProvider {
  /** Stable provider key, stored on Payment.provider ('mock' | 'stripe'). */
  name: string;
  createIntent(input: CreateIntentInput): Promise<CreateIntentResult>;
  confirm(
    providerIntentId: string,
    paymentMethodToken: string,
  ): Promise<ConfirmResult>;
  refund(
    providerIntentId: string,
    amountCents: number,
  ): Promise<RefundResult>;
  /** Constant-time signature check over the RAW (unparsed) body. */
  verifyWebhook(rawBody: Buffer | string, signature: string): boolean;
  parseEvent(rawBody: Buffer | string): WebhookEvent;
}

/** Nest DI token for the currently-active PaymentProvider. */
export const PAYMENT_PROVIDER_TOKEN = 'PAYMENT_PROVIDER';

/** Active provider name from env (PAYMENT_PROVIDER=mock|stripe). */
export function getActiveProviderName(): string {
  return (process.env.PAYMENT_PROVIDER ?? 'mock').trim().toLowerCase();
}

export function rawBodyToString(rawBody: Buffer | string): string {
  return Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
}
