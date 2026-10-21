import { Global, Module } from '@nestjs/common';

import { STORAGE_PROVIDER } from './storage-provider.js';
import { UrlPassthroughStorageProvider } from './url-passthrough-storage.provider.js';

@Global()
@Module({
  providers: [
    UrlPassthroughStorageProvider,
    {
      provide: STORAGE_PROVIDER,
      useExisting: UrlPassthroughStorageProvider,
    },
  ],
  exports: [STORAGE_PROVIDER, UrlPassthroughStorageProvider],
})
export class StorageModule {}
