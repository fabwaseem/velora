import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';

import {
  CurrentUser,
  Roles,
  RolesGuard,
  type SessionUser,
} from '../../common/index.js';
import type { AdminActor } from '../admin/admin.service.js';
import { CmsService, type UploadedFileLike } from './cms.service.js';
import { SettingsService } from './settings.service.js';

/**
 * Admin storefront management: settings, content pages, homepage sections
 * and media. ADMIN-only via RolesGuard; the frontend hiding is never the
 * authorization boundary.
 */
@Controller('admin')
@Roles('ADMIN')
@UseGuards(RolesGuard)
export class AdminStorefrontController {
  constructor(
    private readonly settings: SettingsService,
    private readonly cms: CmsService,
  ) {}

  private actor(user: SessionUser | null, req: Request): AdminActor {
    return {
      id: user?.id ?? '',
      email: user?.email ?? undefined,
      ip: req.ip,
    };
  }

  /* ── Settings ──────────────────────────────────────────────────────── */

  @Get('settings')
  getSettings() {
    return this.settings.getSettings();
  }

  @Put('settings')
  updateSettings(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.settings.updateSettings(this.actor(user, req), body);
  }

  /* ── Content pages ─────────────────────────────────────────────────── */

  @Get('content-pages')
  listPages() {
    return this.cms.listPages(false);
  }

  @Get('content-pages/:slug')
  getPage(@Param('slug') slug: string) {
    return this.cms.getPage(slug, false);
  }

  @Put('content-pages')
  upsertPage(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.cms.upsertPage(this.actor(user, req), body);
  }

  @Delete('content-pages/:slug')
  async deletePage(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('slug') slug: string,
  ) {
    await this.cms.deletePage(this.actor(user, req), slug);
    return { ok: true };
  }

  /* ── Homepage sections ─────────────────────────────────────────────── */

  @Get('home-sections')
  listSections() {
    return this.cms.listSections(false);
  }

  @Post('home-sections')
  createSection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.cms.createSection(this.actor(user, req), body);
  }

  @Put('home-sections/reorder')
  reorderSections(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.cms.reorderSections(this.actor(user, req), body);
  }

  @Put('home-sections/:id')
  updateSection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.cms.updateSection(this.actor(user, req), id, body);
  }

  @Delete('home-sections/:id')
  async deleteSection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    await this.cms.deleteSection(this.actor(user, req), id);
    return { ok: true };
  }

  /* ── Media ─────────────────────────────────────────────────────────── */

  @Get('media')
  listMedia() {
    return this.cms.listMedia();
  }

  @Post('media')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 6 * 1024 * 1024 } }),
  )
  uploadMedia(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @UploadedFile() file: UploadedFileLike,
  ) {
    return this.cms.saveMedia(this.actor(user, req), file);
  }

  @Delete('media/:id')
  async deleteMedia(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    await this.cms.deleteMedia(this.actor(user, req), id);
    return { ok: true };
  }
}
