// Ex 1.2 / Bonus A4 — magic-byte sniffing. The client-supplied MIME type and file extension are only
// claims; these signatures are what the bytes actually are.
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

const startsWith = (buf: Uint8Array, sig: readonly number[], offset = 0) =>
  buf.length >= offset + sig.length && sig.every((byte, i) => buf[offset + i] === byte);

const JPEG = [0xff, 0xd8, 0xff] as const;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const RIFF = [0x52, 0x49, 0x46, 0x46] as const; // "RIFF"
const WEBP = [0x57, 0x45, 0x42, 0x50] as const; // "WEBP" at offset 8

/** Number of leading bytes needed to classify any allowed type. */
export const SNIFF_BYTES = 12;

export function detectImageType(buf: Uint8Array): AllowedImageType | null {
  if (startsWith(buf, JPEG)) return 'image/jpeg';
  if (startsWith(buf, PNG)) return 'image/png';
  if (startsWith(buf, RIFF) && startsWith(buf, WEBP, 8)) return 'image/webp';
  return null;
}

export const matchesDeclaredType = (buf: Uint8Array, declared: string) => detectImageType(buf) === declared;
