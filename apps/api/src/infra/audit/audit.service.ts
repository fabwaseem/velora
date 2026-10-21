import { Injectable, Logger } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditRecordInput {
  actorId?: string;
  actorEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes an AuditLog row. Errors are swallowed (with a warning log):
   * auditing must never break the request that triggered it.
   */
  async record(input: AuditRecordInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: input.actorId,
          actorEmail: input.actorEmail,
          action: input.action,
          entity: input.entity,
          entityId: input.entityId,
          meta: input.meta as Prisma.InputJsonValue | undefined,
          ip: input.ip,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to write audit log (${input.action} on ${input.entity}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
