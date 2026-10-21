import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';

import { CmsService } from './cms.service.js';
import { SettingsService } from './settings.service.js';

/**
 * Public storefront configuration + CMS endpoints. Only data that is safe
 * for anonymous visitors is exposed here: bank account details are NOT
 * part of the public settings (they are served by /checkout/payment-methods
 * to shoppers at checkout), and payment proofs are never public.
 */
@AllowAnonymous()
@Controller('storefront')
export class StorefrontController {
  constructor(
    private readonly settings: SettingsService,
    private readonly cms: CmsService,
  ) {}

  @Get('settings')
  publicSettings() {
    return this.settings.getPublicSettings();
  }

  @Get('pages')
  pages() {
    return this.cms.listPages(true);
  }

  @Get('pages/:slug')
  page(@Param('slug') slug: string) {
    return this.cms.getPage(slug, true);
  }

  @Get('home-sections')
  homeSections() {
    return this.cms.listSections(true);
  }
}

@AllowAnonymous()
@Controller('media')
export class MediaController {
  constructor(private readonly cms: CmsService) {}

  @Get(':id')
  async media(@Param('id') id: string, @Res() res: Response) {
    const asset = await this.cms.getMedia(id);
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader(
      'Cache-Control',
      'public, max-age=31536000, immutable',
    );
    res.send(Buffer.from(asset.bytes));
  }
}
