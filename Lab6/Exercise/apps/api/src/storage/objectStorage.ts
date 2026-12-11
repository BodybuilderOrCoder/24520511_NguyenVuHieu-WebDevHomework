// Ex 1.1 — the API never touches image bytes on the post path. It only signs short-lived PUT URLs for an
// S3-compatible bucket (Cloudflare R2 in production, the local emulator in development) and maps the
// public CDN URL back to a key. Credentials come from process.env and never leave this module.
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Credentials } from './sigv4.ts';

export const PRESIGN_EXPIRES_SECONDS = 120;

export interface StorageConfig {
  endpoint: string;
  bucket: string;
  cdnBaseUrl: string;
  credentials: Credentials;
  region?: string;
}

export interface ObjectStorage {
  presignPut(input: { key: string; contentType: string; contentLength: number }): Promise<{ uploadUrl: string; expiresIn: number }>;
  publicUrl(key: string): string;
  /** Key for a URL under CDN_BASE_URL, or null for anything else (foreign host, dot segments, query…). */
  keyFromPublicUrl(url: string): string | null;
  /** First `bytes` bytes of a stored object via the public CDN (HTTP Range), or null if missing. */
  readPrefix(key: string, bytes: number): Promise<Buffer | null>;
  /** Server-side upload for small proxied files (avatars); goes through the same presigned check. */
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
}

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/');

export function createObjectStorage(config: StorageConfig): ObjectStorage {
  const cdnBase = config.cdnBaseUrl.replace(/\/+$/, '');
  const s3 = new S3Client({
    region: config.region ?? 'auto',
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: config.credentials,
    // Default flexible checksums add x-amz-checksum-* params the browser cannot satisfy on a presigned PUT.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  const storage: ObjectStorage = {
    async presignPut({ key, contentType, contentLength }) {
      const command = new PutObjectCommand({ Bucket: config.bucket, Key: key, ContentType: contentType, ContentLength: contentLength });
      const uploadUrl = await getSignedUrl(s3, command, {
        expiresIn: PRESIGN_EXPIRES_SECONDS,
        signableHeaders: new Set(['content-type', 'content-length']),
      });
      return { uploadUrl, expiresIn: PRESIGN_EXPIRES_SECONDS };
    },
    publicUrl: (key) => `${cdnBase}/${encodeKey(key)}`,
    keyFromPublicUrl(url) {
      if (!url.startsWith(`${cdnBase}/`)) return null;
      const rest = url.slice(cdnBase.length + 1);
      if (/[?#\\]|%2f|%5c/i.test(rest)) return null;
      const segments = rest.split('/').map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return '';
        }
      });
      if (segments.some((s) => s === '' || s === '.' || s === '..')) return null;
      return segments.join('/');
    },
    async readPrefix(key, bytes) {
      const res = await fetch(storage.publicUrl(key), { headers: { Range: `bytes=0-${bytes - 1}` } });
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer()).subarray(0, bytes);
    },
    async putObject(key, body, contentType) {
      const { uploadUrl } = await storage.presignPut({ key, contentType, contentLength: body.length });
      const res = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body });
      if (!res.ok) throw new Error(`Object storage rejected ${key}: HTTP ${res.status}`);
    },
  };
  return storage;
}
