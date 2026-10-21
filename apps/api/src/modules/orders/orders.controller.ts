import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AllowAnonymous, Session } from '@thallesp/nestjs-better-auth';
import type { Request, Response } from 'express';

import type { UploadedFileLike } from '../../common/upload.js';

import {
  extractAuthUser,
  OrdersService,
  type AuthUser,
} from './orders.service.js';

/**
 * Customer order endpoints. Authentication is enforced by the global
 * Better Auth guard; the handlers additionally resolve the session user
 * and scope every read/write to that user (admins may access any order).
 * The tracking endpoint is public but only answers when the supplied
 * email matches the order's email.
 */
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  async list(
    @Session() session: unknown,
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const user = this.requireUser(session, req);
    return this.orders.listOrdersForUser(user.id, {
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get(':orderNumber')
  async getOne(
    @Session() session: unknown,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
  ) {
    const user = this.requireUser(session, req);
    return this.orders.getOrderForUser(orderNumber, user);
  }

  @Post(':orderNumber/cancel')
  async cancel(
    @Session() session: unknown,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
  ) {
    const user = this.requireUser(session, req);
    return this.orders.cancelOrder(orderNumber, user);
  }

  @Post(':orderNumber/return')
  async requestReturn(
    @Session() session: unknown,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Body()
    body: {
      reason: string;
      items: { variantId?: string; orderItemId?: string; qty: number }[];
    },
  ) {
    const user = this.requireUser(session, req);
    return this.orders.requestReturn(orderNumber, user, body);
  }

  /** Upload a bank-transfer payment proof (owner only). */
  @Post(':orderNumber/payment-proof')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 6 * 1024 * 1024 } }),
  )
  async uploadProof(
    @Session() session: unknown,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @UploadedFile() file: UploadedFileLike,
  ) {
    const user = this.requireUser(session, req);
    return this.orders.uploadPaymentProof(orderNumber, user, file);
  }

  /** Download the uploaded proof (owner or admin only — never public). */
  @Get(':orderNumber/payment-proof')
  async downloadProof(
    @Session() session: unknown,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Res() res: Response,
  ) {
    const user = this.requireUser(session, req);
    const proof = await this.orders.getPaymentProof(orderNumber, user);
    res.setHeader('Content-Type', proof.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${proof.fileName.replace(/"/g, '')}"`,
    );
    res.send(Buffer.from(proof.bytes));
  }

  @AllowAnonymous()
  @Get('track/:orderNumber')
  async track(
    @Param('orderNumber') orderNumber: string,
    @Query('email') email?: string,
  ) {
    if (!email?.trim()) {
      throw new BadRequestException('email query parameter is required');
    }
    return this.orders.trackOrder(orderNumber, email);
  }

  private requireUser(session: unknown, req: Request): AuthUser {
    const user = extractAuthUser(session, req);
    if (!user) throw new UnauthorizedException('Authentication required.');
    return user;
  }
}
