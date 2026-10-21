import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { AllowAnonymous, Session } from '@thallesp/nestjs-better-auth';
import type { Request, Response } from 'express';

import { extractAuthUser } from '../orders/orders.service.js';
import { CheckoutService, type CheckoutBody } from './checkout.service.js';

/**
 * POST /checkout requires authentication and an 'Idempotency-Key' header.
 * Returns 201 with the OrderDto on a fresh paid order, 200 with the
 * existing OrderDto on an idempotent replay, and 402 (thrown by the
 * service) when the payment is declined.
 */
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @AllowAnonymous()
  @Get('shipping-methods')
  async shippingMethods() {
    return this.checkoutService.listShippingMethods();
  }

  @Post()
  async checkout(
    @Session() session: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: CheckoutBody,
  ) {
    const user = extractAuthUser(session, req);
    if (!user) throw new UnauthorizedException('Authentication required.');
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException('Idempotency-Key header is required');
    }
    const result = await this.checkoutService.checkout(
      user,
      idempotencyKey,
      body,
    );
    res.status(result.created ? 201 : 200);
    return result.order;
  }
}
