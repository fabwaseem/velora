import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddressDto,
  CreateAddress,
  NotificationDto,
  UpdateAddress,
  UpdateProfile,
  UserProfileDto,
} from '@repo/contracts';

import type { Address, Notification, User } from '../../generated/prisma/client.js';
import { AuditService } from '../../infra/audit/audit.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

export interface NotificationsPage {
  items: NotificationDto[];
  unreadCount: number;
  page: number;
  limit: number;
  total: number;
}

function toProfile(user: User): UserProfileDto & { emailVerified: boolean } {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? undefined,
    role: user.role,
    phone: user.phone ?? undefined,
    tier: user.tier ?? undefined,
    memberSince: user.memberSince ?? user.createdAt.toISOString(),
    createdAt: user.createdAt.toISOString(),
    emailVerified: user.emailVerified,
  };
}

function toAddress(address: Address): AddressDto {
  return {
    id: address.id,
    label: address.label,
    fullName: address.fullName,
    line1: address.line1,
    line2: address.line2 ?? undefined,
    city: address.city,
    state: address.state,
    zip: address.zip,
    country: address.country,
    phone: address.phone,
    isDefault: address.isDefault,
  };
}

function toNotification(notification: Notification): NotificationDto {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    read: notification.read,
    createdAt: notification.createdAt.toISOString(),
    data:
      notification.data && typeof notification.data === 'object'
        ? (notification.data as Record<string, unknown>)
        : undefined,
  };
}

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');
    return toProfile(user);
  }

  async updateProfile(userId: string, input: UpdateProfile) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        phone: input.phone,
        image: input.image,
      },
    });
    await this.audit.record({
      actorId: userId,
      actorEmail: user.email,
      action: 'account.profile.update',
      entity: 'User',
      entityId: userId,
    });
    return toProfile(user);
  }

  async deleteAccount(userId: string, ip?: string): Promise<{ deleted: true }> {
    // Soft-delete AND revoke every session in one transaction: the
    // account is locked out immediately, on every device — any cookie
    // minted before deletion stops resolving the moment this commits.
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { deletedAt: new Date(), disabled: true },
      });
      await tx.session.deleteMany({ where: { userId } });
      return updated;
    });
    await this.audit.record({
      actorId: userId,
      actorEmail: user.email,
      action: 'account.delete',
      entity: 'User',
      entityId: userId,
      ip,
    });
    return { deleted: true };
  }

  async listAddresses(userId: string): Promise<AddressDto[]> {
    const rows = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { id: 'asc' }],
    });
    return rows.map(toAddress);
  }

  async createAddress(
    userId: string,
    input: CreateAddress,
  ): Promise<AddressDto> {
    const created = await this.prisma.$transaction(async (tx) => {
      const count = await tx.address.count({ where: { userId } });
      const makeDefault = count === 0 || input.isDefault === true;
      if (makeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          userId,
          label: input.label,
          fullName: input.fullName,
          line1: input.line1,
          line2: input.line2,
          city: input.city,
          state: input.state,
          zip: input.zip,
          country: input.country,
          phone: input.phone,
          isDefault: makeDefault,
        },
      });
    });
    return toAddress(created);
  }

  private async findOwnedAddress(userId: string, id: string): Promise<Address> {
    const address = await this.prisma.address.findFirst({
      where: { id, userId },
    });
    if (!address) throw new NotFoundException('Address not found');
    return address;
  }

  async updateAddress(
    userId: string,
    id: string,
    input: UpdateAddress,
  ): Promise<AddressDto> {
    await this.findOwnedAddress(userId, id);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, NOT: { id } },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id },
        data: {
          label: input.label,
          fullName: input.fullName,
          line1: input.line1,
          line2: input.line2,
          city: input.city,
          state: input.state,
          zip: input.zip,
          country: input.country,
          phone: input.phone,
          isDefault: input.isDefault,
        },
      });
    });
    return toAddress(updated);
  }

  async deleteAddress(userId: string, id: string): Promise<{ deleted: true }> {
    const address = await this.findOwnedAddress(userId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id } });
      if (address.isDefault) {
        const oldest = await tx.address.findFirst({
          where: { userId },
          orderBy: { id: 'asc' },
        });
        if (oldest) {
          await tx.address.update({
            where: { id: oldest.id },
            data: { isDefault: true },
          });
        }
      }
    });
    return { deleted: true };
  }

  async setDefaultAddress(userId: string, id: string): Promise<AddressDto> {
    await this.findOwnedAddress(userId, id);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.address.updateMany({
        where: { userId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
      return tx.address.update({
        where: { id },
        data: { isDefault: true },
      });
    });
    return toAddress(updated);
  }

  async listNotifications(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<NotificationsPage> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const [rows, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, read: false } }),
    ]);
    return {
      items: rows.map(toNotification),
      unreadCount,
      page: safePage,
      limit: safeLimit,
      total,
    };
  }

  async markNotificationRead(
    userId: string,
    id: string,
  ): Promise<NotificationDto> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) throw new NotFoundException('Notification not found');
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { read: true },
    });
    return toNotification(updated);
  }

  async markAllNotificationsRead(
    userId: string,
  ): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { updated: result.count };
  }
}
