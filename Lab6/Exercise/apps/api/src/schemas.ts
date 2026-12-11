import { z } from 'zod';
import { ALLOWED_IMAGE_TYPES } from './lib/magicBytes.ts';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Sprint 2 — the sign request is the only place the client declares MIME + size; both are bound into the URL.
export const SignRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_IMAGE_TYPES),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
});

// Unknown keys (e.g. a spoofed authorUid) are stripped: identity comes from the verified token only.
export const CreatePostSchema = z.object({
  caption: z.string().trim().min(1).max(500),
  mediaUrl: z.url({ protocol: /^https?$/ }).max(2048),
});

export const EXTENSION_BY_TYPE = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
