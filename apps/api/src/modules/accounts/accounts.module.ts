import { Module } from '@nestjs/common';

import { AuditModule } from '../../infra/audit/audit.module.js';
import { PrismaModule } from '../../infra/prisma/prisma.module.js';
import { AccountsController } from './accounts.controller.js';
import { AccountsService } from './accounts.service.js';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [AccountsController],
  providers: [AccountsService],
  exports: [AccountsService],
})
export class AccountsModule {}
