import { BadRequestException } from '@nestjs/common';

export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];

/** Payment proofs: images or PDF receipts/statements. */
export const PROOF_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Validate an uploaded file's presence, type and size. Throws 400s. */
export function assertValidUpload(
  file: UploadedFileLike | undefined,
  allowed: string[],
): UploadedFileLike {
  if (!file || !file.buffer || file.size === 0) {
    throw new BadRequestException('No file was uploaded.');
  }
  if (!allowed.includes(file.mimetype)) {
    throw new BadRequestException(
      `Unsupported file type '${file.mimetype}'. Allowed: ${allowed
        .map((m) => m.split('/')[1])
        .join(', ')}.`,
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new BadRequestException('File is too large (maximum 5 MB).');
  }
  return file;
}
