# Payments

## Provider model

All payments go through the `PaymentProvider` interface
(`apps/api/src/modules/payments/payment-provider.ts`):

```ts
interface PaymentProvider {
  createIntent({ orderId, amountCents, currency, idempotencyKey })
  confirm(providerIntentId, paymentMethodToken)
  refund(providerIntentId, amountCents)
  verifyWebhook(rawBody, signature): boolean
  parseEvent(rawBody): WebhookEvent
}
```

Selected by `PAYMENT_PROVIDER=mock|stripe`. Order payment status changes
**only** through verified webhook events or provider confirmations processed
by `PaymentsService.processEvent` — the same idempotent pipeline for both.
Events are deduplicated in the `PaymentEvent` table on
`(provider, providerEventId)`; replays return `{ received: true,
duplicate: true }` with no side effects.

**Never store raw card data.** The API accepts payment *tokens* only.

## Mock provider (default, dev/test)

Deterministic by token:

| Token | Outcome |
| --- | --- |
| contains `4242` or `tok_success` | succeeds |
| contains `0002` or `tok_decline` | fails — `card_declined` |
| contains `9995` or `tok_insufficient` | fails — `insufficient_funds` |
| any other `tok_…` | succeeds |

So the classic test numbers work as tokens: `tok_4242424242424242`,
`tok_4000000000000002`, `tok_4000000000009995`.

Webhooks: `POST /api/v1/payments/webhook/mock` with header
`x-webhook-signature: <hex HMAC-SHA256 of the raw body, keyed by
MOCK_WEBHOOK_SECRET>`. Event body:

```json
{ "id": "mock_evt_…", "type": "payment.succeeded | payment.failed | payment.refunded",
  "providerIntentId": "mock_pi_…", "orderId": "…", "amountCents": 12345 }
```

`MockPaymentProvider.sign(payload)` (exported) produces the signature —
used by the smoke script and tests.

## Adding Stripe (production)

The `StripePaymentProvider` in the codebase is a **skeleton**: the
`verifyWebhook` implementation is real (Stripe's `t=…,v1=…` HMAC scheme over
`${t}.${rawBody}`) and `parseEvent` maps `payment_intent.succeeded`,
`payment_intent.payment_failed`, `charge.refunded` to the internal event
types, but `createIntent`/`confirm`/`refund` throw until the Stripe SDK is
wired. To complete it:

1. `npm install -w api stripe`
2. Implement the three methods with the SDK:
   - `createIntent` → `paymentIntents.create({ amount, currency,
     metadata: { orderId } }, { idempotencyKey })`
   - `confirm` → the storefront should collect card details with
     **Stripe.js / Payment Element** and send the resulting PaymentMethod id
     as the token — raw card numbers must never reach this API.
   - `refund` → `refunds.create({ payment_intent, amount })`
3. Set env: `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET`.
4. In the Stripe dashboard, register the webhook endpoint
   `https://<api-origin>/api/v1/payments/webhook/stripe` for
   `payment_intent.succeeded`, `payment_intent.payment_failed`,
   `charge.refunded` and copy its signing secret into
   `STRIPE_WEBHOOK_SECRET`.
5. Verify with `stripe trigger payment_intent.succeeded` (Stripe CLI)
   against a staging deployment before going live.

## Idempotency

- `POST /api/v1/checkout` and payment-intent creation require an
  `Idempotency-Key` header; replays return the original result.
- Webhook processing is deduplicated by stored provider event ids.
- Refunds flow through the same event pipeline (`initiateRefund` →
  `payment.refunded` event), so order/payment status stays consistent.
