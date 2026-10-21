import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { StorageProvider } from './storage-provider.js';

/**
 * Default storage (`STORAGE_PROVIDER=url`): product imagery is referenced
 * by external URL, nothing is uploaded. Absolute http(s) keys pass through
 * unchanged; relative keys resolve under `${WEB_ORIGIN}/uploads/`.
 */
@Injectable()
export class UrlPassthroughStorageProvider implements StorageProvider {
  constructor(@Optional() private readonly config?: ConfigService) {}

  getUrl(key: string): string {
    if (/^https?:\/\//i.test(key)) return key;
    const origin =
      this.config?.get<string>('WEB_ORIGIN') ??
      process.env.WEB_ORIGIN ??
      'http://localhost:3000';
    return `${origin.replace(/\/$/, '')}/uploads/${key.replace(/^\//, '')}`;
  }

  async put(
    key: string,
    _body: Buffer | Uint8Array | string,
  ): Promise<string> {
    return this.getUrl(key);
  }
}
