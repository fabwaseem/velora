/** Injection token for the active {@link StorageProvider}. */
export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');

export interface StorageProvider {
  /** Stores (or references) `body` under `key` and resolves to its public URL. */
  put(key: string, body: Buffer | Uint8Array | string): Promise<string>;
  /** Public URL for a stored key. */
  getUrl(key: string): string;
}
