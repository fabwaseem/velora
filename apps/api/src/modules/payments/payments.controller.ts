import {
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';

import { PaymentsService } from './payments.service.js';

type RawBodyRequest = Request & { rawBody?: Buffer };

/**
 * Provider webhook receiver (public; authenticity comes from the HMAC
 * signature, verified inside PaymentsService.processWebhook).
 *
 * Expects the app to be bootstrapped with rawBody enabled (main.ts uses
 * `rawBody: true`) so the signature is checked over the exact bytes the
 * provider sent. Signature header: 'x-webhook-signature' for the mock
 * provider, 'stripe-signature' for Stripe.
 */
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @AllowAnonymous()
  @Post('webhook/:provider')
  @HttpCode(200)
  async webhook(
    @Param('provider') provider: string,
    @Req() req: RawBodyRequest,
    @Headers('x-webhook-signature') mockSignature?: string,
    @Headers('stripe-signature') stripeSignature?: string,
  ) {
    const rawBody: Buffer | string =
      req.rawBody ??
      (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));
    const signature =
      provider.trim().toLowerCase() === 'stripe'
        ? (stripeSignature ?? '')
        : (mockSignature ?? '');
    const result = await this.payments.processWebhook(
      provider,
      rawBody,
      signature,
    );
    return result.duplicate
      ? { received: true, duplicate: true }
      : { received: true };
  }
}
