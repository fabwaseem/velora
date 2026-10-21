import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import {
  CreateAddressSchema,
  UpdateAddressSchema,
  UpdateProfileSchema,
} from '@repo/contracts';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';

import { AccountsService } from './accounts.service.js';

function userIdFrom(session: UserSession | null | undefined): string {
  const id = session?.user?.id;
  if (!id) throw new UnauthorizedException('Authentication required');
  return id;
}

function parsePage(value?: string): number {
  const parsed = value ? Number.parseInt(value, 10) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function parseLimit(value?: string): number {
  const parsed = value ? Number.parseInt(value, 10) : 20;
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 100) : 20;
}

/**
 * All routes require a session: the Better Auth AuthGuard is registered
 * globally by AuthModule and rejects unauthenticated requests before
 * they reach this controller.
 */
@ApiTags('account')
@ApiCookieAuth()
@Controller('account')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get('me')
  async getMe(@Session() session: UserSession) {
    return this.accounts.getProfile(userIdFrom(session));
  }

  @Patch('me')
  async updateMe(@Session() session: UserSession, @Body() body: unknown) {
    const input = UpdateProfileSchema.parse(body ?? {});
    return this.accounts.updateProfile(userIdFrom(session), input);
  }

  @Delete('me')
  async deleteMe(
    @Session() session: UserSession,
    @Req() req: { ip?: string },
  ) {
    return this.accounts.deleteAccount(userIdFrom(session), req.ip);
  }

  @Get('addresses')
  async listAddresses(@Session() session: UserSession) {
    return this.accounts.listAddresses(userIdFrom(session));
  }

  @Post('addresses')
  async createAddress(@Session() session: UserSession, @Body() body: unknown) {
    const input = CreateAddressSchema.parse(body);
    return this.accounts.createAddress(userIdFrom(session), input);
  }

  @Patch('addresses/:id')
  async updateAddress(
    @Session() session: UserSession,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const input = UpdateAddressSchema.parse(body ?? {});
    return this.accounts.updateAddress(userIdFrom(session), id, input);
  }

  @Delete('addresses/:id')
  async deleteAddress(@Session() session: UserSession, @Param('id') id: string) {
    return this.accounts.deleteAddress(userIdFrom(session), id);
  }

  @Post('addresses/:id/default')
  async setDefaultAddress(
    @Session() session: UserSession,
    @Param('id') id: string,
  ) {
    return this.accounts.setDefaultAddress(userIdFrom(session), id);
  }

  @Get('notifications')
  async listNotifications(
    @Session() session: UserSession,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.accounts.listNotifications(
      userIdFrom(session),
      parsePage(page),
      parseLimit(limit),
    );
  }

  @Post('notifications/:id/read')
  async markNotificationRead(
    @Session() session: UserSession,
    @Param('id') id: string,
  ) {
    return this.accounts.markNotificationRead(userIdFrom(session), id);
  }

  @Post('notifications/read-all')
  async markAllNotificationsRead(@Session() session: UserSession) {
    return this.accounts.markAllNotificationsRead(userIdFrom(session));
  }
}
