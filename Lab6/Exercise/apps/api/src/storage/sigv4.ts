// Verifies an AWS Signature V4 *presigned* (query-string) request — the same check Cloudflare R2 and S3
// run before accepting a PUT. Used by the local object-store emulator so the offline stack enforces the
// real security properties: secret never leaves the API, URL expires, and the signed headers
// (host, content-type, content-length) cannot be changed by the uploader.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export interface Credentials {
  accessKeyId: string;
  secretAccessKey: string;
}

export interface PresignedRequest {
  method: string;
  /** Path exactly as received, e.g. `/bucket/evidence/uid/1.png` (still percent-encoded). */
  rawPath: string;
  /** Query string without the leading `?`. */
  rawQuery: string;
  /** Lower-case header names. */
  headers: Record<string, string | string[] | undefined>;
  now: number;
}

export type VerifyResult =
  | { ok: true; signedHeaders: string[] }
  | { ok: false; code: 'AccessDenied' | 'SignatureDoesNotMatch' | 'AuthorizationQueryParametersError'; message: string };

const MAX_EXPIRES_SECONDS = 7 * 24 * 3600;
const CLOCK_SKEW_MS = 15 * 60 * 1000;

const rfc3986 = (value: string) =>
  encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const sha256Hex = (data: string) => createHash('sha256').update(data, 'utf8').digest('hex');
const hmac = (key: Buffer | string, data: string) => createHmac('sha256', key).update(data, 'utf8').digest();

function parseQuery(rawQuery: string): [string, string][] {
  if (!rawQuery) return [];
  return rawQuery.split('&').map((pair) => {
    const eq = pair.indexOf('=');
    const key = eq === -1 ? pair : pair.slice(0, eq);
    const value = eq === -1 ? '' : pair.slice(eq + 1);
    return [decodeURIComponent(key), decodeURIComponent(value)];
  });
}

function parseAmzDate(value: string): number | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number) as [number, number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

const headerValue = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(',') : (v ?? '')).trim().replace(/\s+/g, ' ');

export function verifyPresignedRequest(req: PresignedRequest, credentials: Credentials, requiredSignedHeaders: string[] = ['host']): VerifyResult {
  const pairs = parseQuery(req.rawQuery);
  const q = new Map(pairs);
  const fail = (code: Exclude<VerifyResult, { ok: true }>['code'], message: string): VerifyResult => ({ ok: false, code, message });

  const algorithm = q.get('X-Amz-Algorithm');
  const credential = q.get('X-Amz-Credential');
  const amzDate = q.get('X-Amz-Date');
  const expires = Number(q.get('X-Amz-Expires'));
  const signedHeadersRaw = q.get('X-Amz-SignedHeaders');
  const signature = q.get('X-Amz-Signature');
  if (algorithm !== 'AWS4-HMAC-SHA256' || !credential || !amzDate || !signedHeadersRaw || !signature) {
    return fail('AccessDenied', 'Request is not signed');
  }
  if (!Number.isInteger(expires) || expires < 1 || expires > MAX_EXPIRES_SECONDS) {
    return fail('AuthorizationQueryParametersError', 'X-Amz-Expires must be between 1 and 604800 seconds');
  }
  const signedAt = parseAmzDate(amzDate);
  if (signedAt === null) return fail('AuthorizationQueryParametersError', 'Invalid X-Amz-Date');
  if (req.now > signedAt + expires * 1000) return fail('AccessDenied', 'Request has expired');
  if (signedAt - req.now > CLOCK_SKEW_MS) return fail('AccessDenied', 'Request is signed in the future');

  const [accessKeyId, scopeDate, region, service, terminator] = credential.split('/');
  if (accessKeyId !== credentials.accessKeyId || terminator !== 'aws4_request' || !scopeDate || !region || !service) {
    return fail('AccessDenied', 'Invalid credential scope');
  }
  if (scopeDate !== amzDate.slice(0, 8)) return fail('AccessDenied', 'Credential date does not match X-Amz-Date');

  const signedHeaders = signedHeadersRaw.split(';');
  for (const required of requiredSignedHeaders) {
    if (!signedHeaders.includes(required)) return fail('AccessDenied', `Header "${required}" must be signed`);
  }

  const canonicalUri = req.rawPath
    .split('/')
    .map((segment) => rfc3986(decodeURIComponent(segment)))
    .join('/');
  const canonicalQuery = pairs
    .filter(([key]) => key !== 'X-Amz-Signature')
    .map(([key, value]) => [rfc3986(key), rfc3986(value)] as const)
    .sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : 1) : ak < bk ? -1 : 1))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  const canonicalHeaders = signedHeaders.map((name) => `${name}:${headerValue(req.headers[name])}\n`).join('');
  const payloadHash = headerValue(req.headers['x-amz-content-sha256']) || 'UNSIGNED-PAYLOAD';
  const canonicalRequest = [req.method.toUpperCase(), canonicalUri, canonicalQuery, canonicalHeaders, signedHeadersRaw, payloadHash].join('\n');

  const scope = `${scopeDate}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${credentials.secretAccessKey}`, scopeDate), region), service), 'aws4_request');
  const expected = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return fail('SignatureDoesNotMatch', 'The request signature we calculated does not match the signature you provided');
  }
  return { ok: true, signedHeaders };
}
