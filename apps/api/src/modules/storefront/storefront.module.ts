import { Module } from '@nestjs/common';

import { AdminStorefrontController } from './admin-storefront.controller.js';
import { CmsService } from './cms.service.js';
import { NotificationsService } from './notifications.service.js';
import { SettingsService } from './settings.service.js';
import {
  MediaController,
  StorefrontController,
} from './storefront.controller.js';

/**
 * Storefront management: DB-backed settings, CMS content, media and
 * transactional notifications. PrismaService / CacheService / AuditService /
 * EMAIL_PROVIDER come from global infra modules.
 */
@Module({
  controllers: [
    StorefrontController,
    MediaController,
    AdminStorefrontController,
  ],
  providers: [SettingsService, CmsService, NotificationsService],
  exports: [SettingsService, CmsService, NotificationsService],
})
export class StorefrontModule {}
