import { z } from 'zod';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Two-tier guard (Slide 24 invariant 3): the client rejects obviously bad files before asking for a
// signature; the API re-validates with its own schema and the stored object's magic bytes.
export const EvidenceFileSchema = z
  .instanceof(File, { message: 'Choose an image to upload' })
  .refine((f) => f.size > 0, 'Choose an image to upload')
  .refine((f) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type), 'Only JPEG, PNG or WebP images are allowed')
  .refine((f) => f.size <= MAX_UPLOAD_BYTES, 'Image must be 5 MB or smaller');

export const EvidenceFormSchema = z.object({
  caption: z.string().trim().min(1, 'Describe the evidence').max(500, 'Keep the caption under 500 characters'),
  evidence: EvidenceFileSchema,
});

export const SignResponseSchema = z.object({
  uploadUrl: z.url(),
  publicUrl: z.url(),
  key: z.string(),
  expiresIn: z.number().int().positive(),
});
export type SignResponse = z.infer<typeof SignResponseSchema>;

export const AvatarResponseSchema = z.object({ avatarUrl: z.url() });
