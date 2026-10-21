import { createHmac } from 'node:crypto';

import { MockPaymentProvider, sign } from './mock-payment.provider.js';
import { StripePaymentProvider } from './stripe-payment.provider.js';

describe('MockPaymentProvider token mapping', () => {
  const provider = new MockPaymentProvider('unit-test-secret');

  async function confirmWith(token: string) {
    const intent = await provider.createIntent({
      orderId: 'order-1',
      amountCents: 4200,
      currency: 'usd',
      idempotencyKey: `key-${token}`,
    });
    return provider.confirm(intent.providerIntentId, token);
  }

  it('succeeds for tokens containing 4242', async () => {
    const result = await confirmWith('tok_visa_4242');
    expect(result.status).toBe('succeeded');
    expect(result.event.type).toBe('payment.succeeded');
    expect(result.event.orderId).toBe('order-1');
    expect(result.event.amountCents).toBe(4200);
  });

  it("succeeds for 'tok_success'", async () => {
    expect((await confirmWith('tok_success')).status).toBe('succeeded');
  });

  it('succeeds for any other tok_ token', async () => {
    expect((await confirmWith('tok_whatever')).status).toBe('succeeded');
  });

  it('declines tokens containing 0002 with card_declined', async () => {
    const result = await confirmWith('tok_charge_0002');
    expect(result.status).toBe('failed');
    expect(result.failureCode).toBe('card_declined');
    expect(result.event.type).toBe('payment.failed');
    expect(result.event.failureCode).toBe('card_declined');
  });

  it("declines 'tok_decline' with card_declined", async () => {
    const result = await confirmWith('tok_decline');
    expect(result.status).toBe('failed');
    expect(result.failureCode).toBe('card_declined');
  });

  it('fails tokens containing 9995 with insufficient_funds', async () => {
    const result = await confirmWith('tok_9995');
    expect(result.status).toBe('failed');
    expect(result.failureCode).toBe('insufficient_funds');
  });

  it("fails 'tok_insufficient' with insufficient_funds", async () => {
    const result = await confirmWith('tok_insufficient');
    expect(result.status).toBe('failed');
    expect(result.failureCode).toBe('insufficient_funds');
  });

  it('fails unknown non-tok tokens', async () => {
    const result = await confirmWith('garbage');
    expect(result.status).toBe('failed');
    expect(result.failureCode).toBe('card_declined');
  });

  it('builds a deterministic, sanitized, unique-per-key intent id', async () => {
    const a = await provider.createIntent({
      orderId: 'o1',
      amountCents: 100,
      currency: 'usd',
      idempotencyKey: 'key/with spaces.and#chars',
    });
    const b = await provider.createIntent({
      orderId: 'o1',
      amountCents: 100,
      currency: 'usd',
      idempotencyKey: 'key/with spaces.and#chars',
    });
    const c = await provider.createIntent({
      orderId: 'o1',
      amountCents: 100,
      currency: 'usd',
      idempotencyKey: 'other-key',
    });
    expect(a.providerIntentId).toBe(b.providerIntentId);
    expect(a.providerIntentId).not.toBe(c.providerIntentId);
    expect(a.providerIntentId).toBe('mock_pi_key_with_spaces_and_chars');
    expect(a.status).toBe('requires_confirmation');
  });

  it('builds deterministic confirm event ids', async () => {
    const intent = await provider.createIntent({
      orderId: 'o9',
      amountCents: 100,
      currency: 'usd',
      idempotencyKey: 'evt-key',
    });
    const result = await provider.confirm(intent.providerIntentId, 'tok_success');
    expect(result.event.id).toBe(
      `mock_evt_${intent.providerIntentId}_succeeded`,
    );
  });

  it('refunds with a deterministic refund id and refunded event shape', async () => {
    const refund = await provider.refund('mock_pi_abc', 500);
    expect(refund).toEqual({ status: 'succeeded', refundId: 'mock_re_mock_pi_abc' });
    const event = provider.buildRefundEvent('mock_pi_abc', 'order-7', 500);
    expect(event).toEqual({
      id: 'mock_evt_mock_pi_abc_refunded',
      type: 'payment.refunded',
      providerIntentId: 'mock_pi_abc',
      orderId: 'order-7',
      amountCents: 500,
    });
  });
});

describe('MockPaymentProvider webhook signatures', () => {
  const secret = 'unit-test-secret';
  const provider = new MockPaymentProvider(secret);
  const payload = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded' });

  it('sign/verify round-trips', () => {
    const signature = sign(payload, secret);
    expect(provider.verifyWebhook(payload, signature)).toBe(true);
    expect(provider.verifyWebhook(Buffer.from(payload), signature)).toBe(true);
  });

  it("accepts the 'sha256=' prefixed form", () => {
    const signature = sign(payload, secret);
    expect(provider.verifyWebhook(payload, `sha256=${signature}`)).toBe(true);
  });

  it('rejects a tampered payload', () => {
    const signature = sign(payload, secret);
    expect(provider.verifyWebhook(`${payload} `, signature)).toBe(false);
    expect(provider.verifyWebhook('{"id":"evt_2"}', signature)).toBe(false);
  });

  it('rejects signatures from a different secret and empty signatures', () => {
    expect(provider.verifyWebhook(payload, sign(payload, 'other-secret'))).toBe(false);
    expect(provider.verifyWebhook(payload, '')).toBe(false);
    expect(provider.verifyWebhook(payload, 'not-hex')).toBe(false);
  });
});

describe('StripePaymentProvider (skeleton) signature verification', () => {
  const webhookSecret = 'whsec_unit_test';
  const provider = new StripePaymentProvider({ webhookSecret });
  const payload = JSON.stringify({
    id: 'evt_stripe_1',
    type: 'payment_intent.succeeded',
    data: {
      object: {
        id: 'pi_123',
        amount_received: 9900,
        metadata: { orderId: 'order-42' },
      },
    },
  });

  function stripeSignature(body: string, secret: string, t = '1700000000') {
    const v1 = createHmac('sha256', secret)
      .update(`${t}.${body}`, 'utf8')
      .digest('hex');
    return `t=${t},v1=${v1}`;
  }

  it('verifies a correctly constructed t/v1 signature', () => {
    expect(provider.verifyWebhook(payload, stripeSignature(payload, webhookSecret))).toBe(true);
  });

  it('rejects a signature made with the wrong secret', () => {
    expect(provider.verifyWebhook(payload, stripeSignature(payload, 'whsec_wrong'))).toBe(false);
  });

  it('rejects tampered bodies and malformed headers', () => {
    const good = stripeSignature(payload, webhookSecret);
    expect(provider.verifyWebhook(`${payload}x`, good)).toBe(false);
    expect(provider.verifyWebhook(payload, 'garbage')).toBe(false);
    expect(provider.verifyWebhook(payload, '')).toBe(false);
    expect(provider.verifyWebhook(payload, 't=1700000000')).toBe(false);
  });

  it('returns false when no webhook secret is configured', () => {
    const noSecret = new StripePaymentProvider({ webhookSecret: '' });
    expect(noSecret.verifyWebhook(payload, stripeSignature(payload, webhookSecret))).toBe(false);
  });

  it('maps stripe event types in parseEvent', () => {
    const succeeded = provider.parseEvent(payload);
    expect(succeeded).toEqual({
      id: 'evt_stripe_1',
      type: 'payment.succeeded',
      providerIntentId: 'pi_123',
      orderId: 'order-42',
      amountCents: 9900,
    });

    const failed = provider.parseEvent(
      JSON.stringify({
        id: 'evt_2',
        type: 'payment_intent.payment_failed',
        data: { object: { id: 'pi_9', amount: 100, metadata: { orderId: 'o2' } } },
      }),
    );
    expect(failed.type).toBe('payment.failed');
    expect(failed.providerIntentId).toBe('pi_9');

    const refunded = provider.parseEvent(
      JSON.stringify({
        id: 'evt_3',
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_1',
            payment_intent: 'pi_5',
            amount_refunded: 2500,
            metadata: { orderId: 'o3' },
          },
        },
      }),
    );
    expect(refunded.type).toBe('payment.refunded');
    expect(refunded.providerIntentId).toBe('pi_5');
    expect(refunded.amountCents).toBe(2500);
  });

  it('throws the skeleton error for createIntent / confirm / refund', async () => {
    await expect(
      provider.createIntent({
        orderId: 'o',
        amountCents: 1,
        currency: 'usd',
        idempotencyKey: 'k',
      }),
    ).rejects.toThrow(/skeleton/);
    await expect(provider.confirm('pi_1', 'tok_success')).rejects.toThrow(/skeleton/);
    await expect(provider.refund('pi_1', 1)).rejects.toThrow(/skeleton/);
  });
});
