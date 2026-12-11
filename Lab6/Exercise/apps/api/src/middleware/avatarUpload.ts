import multer from 'multer';
import { HttpError } from '../lib/httpError.ts';
import { ALLOWED_IMAGE_TYPES } from '../lib/magicBytes.ts';
import { MAX_UPLOAD_BYTES } from '../schemas.ts';

const allowed: readonly string[] = ALLOWED_IMAGE_TYPES;

/**
 * Ex 1.2 — the only route that proxies bytes through the API (small avatars). multer ≥ 2.3.0 (patched for
 * GHSA-qvfw-j98x-7q72), memory storage, hard limits, and a synchronous MIME filter. The filter only checks
 * the *claimed* type; the route then checks the magic bytes of the buffer.
 */
export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0, parts: 1 },
  fileFilter(_req, file, cb) {
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Only JPEG, PNG or WebP avatars are allowed'));
  },
}).single('avatar');

export function multerErrorMessage(err: multer.MulterError): string {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return 'Avatar exceeds the 5 MB limit';
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
    case 'LIMIT_PART_COUNT':
    case 'LIMIT_FIELD_COUNT':
      return 'Send exactly one file in the "avatar" field';
    default:
      return 'Invalid multipart upload';
  }
}
