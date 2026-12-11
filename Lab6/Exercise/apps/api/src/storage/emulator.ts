// Local stand-in for a Cloudflare R2 / S3 bucket + its public CDN, for offline development and tests.
// It is NOT a toy that accepts anything: every PUT must carry a valid, unexpired SigV4 presigned query
// whose signed headers include host and content-type (see sigv4.ts). Objects live in memory.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type Credentials, verifyPresignedRequest } from './sigv4.ts';

export interface EmulatorOptions {
  port: number;
  host?: string;
  bucket: string;
  credentials: Credentials;
  /** Web origin allowed to PUT from the browser (CORS). */
  allowedOrigin: string;
  maxObjectBytes?: number;
}

export interface ObjectStoreEmulator {
  endpoint: string;
  objectCount: () => number;
  /** Test hook: shifts the emulator clock (ms) to exercise URL expiry. */
  advanceClock: (ms: number) => void;
  close: () => Promise<void>;
}

interface StoredObject {
  body: Buffer;
  contentType: string;
  etag: string;
}

const xmlError = (res: ServerResponse, status: number, code: string, message: string) => {
  res.writeHead(status, { 'Content-Type': 'application/xml' });
  res.end(`<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`);
};

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export async function startObjectStoreEmulator(options: EmulatorOptions): Promise<ObjectStoreEmulator> {
  const { bucket, credentials, allowedOrigin, host = '127.0.0.1', maxObjectBytes = 5 * 1024 * 1024 } = options;
  const objects = new Map<string, StoredObject>();
  let clockOffset = 0;

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    const corsOk = origin === allowedOrigin;
    if (corsOk) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
    }
    const [rawPath = '/', rawQuery = ''] = (req.url ?? '/').split('?', 2) as [string, string?];
    const prefix = `/${bucket}/`;
    if (!rawPath.startsWith(prefix) || rawPath.length === prefix.length) return xmlError(res, 404, 'NoSuchBucket', 'Unknown bucket');
    const key = decodeURIComponent(rawPath.slice(prefix.length));
    if (key.split('/').some((s) => s === '..' || s === '.' || s === '')) return xmlError(res, 400, 'InvalidObjectName', 'Invalid key');

    if (req.method === 'OPTIONS') {
      if (!corsOk) return xmlError(res, 403, 'AccessForbidden', 'CORS origin not allowed');
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'PUT, GET, HEAD',
        'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Max-Age': '600',
      });
      return res.end();
    }

    if (req.method === 'PUT') {
      const verdict = verifyPresignedRequest(
        { method: 'PUT', rawPath, rawQuery, headers: req.headers, now: Date.now() + clockOffset },
        credentials,
        ['host', 'content-type'],
      );
      if (!verdict.ok) {
        req.resume();
        return xmlError(res, 403, verdict.code, verdict.message);
      }
      const body = await readBody(req, maxObjectBytes);
      if (!body) return xmlError(res, 413, 'EntityTooLarge', `Object exceeds ${maxObjectBytes} bytes`);
      const etag = `"${Buffer.from(String(body.length) + key).toString('hex').slice(0, 32)}"`;
      objects.set(key, { body, contentType: String(req.headers['content-type']), etag });
      res.writeHead(200, { ETag: etag });
      return res.end();
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const object = objects.get(key);
      if (!object) return xmlError(res, 404, 'NoSuchKey', 'The specified key does not exist.');
      const headers: Record<string, string> = {
        'Content-Type': object.contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Accept-Ranges': 'bytes',
        ETag: object.etag,
        'Cross-Origin-Resource-Policy': 'cross-origin',
      };
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      if (range) {
        const start = Number(range[1]);
        const end = Math.min(range[2] ? Number(range[2]) : object.body.length - 1, object.body.length - 1);
        if (start > end) return xmlError(res, 416, 'InvalidRange', 'The requested range is not satisfiable');
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${object.body.length}` });
        return res.end(req.method === 'HEAD' ? undefined : object.body.subarray(start, end + 1));
      }
      res.writeHead(200, { ...headers, 'Content-Length': String(object.body.length) });
      return res.end(req.method === 'HEAD' ? undefined : object.body);
    }

    return xmlError(res, 405, 'MethodNotAllowed', 'Method not allowed');
  });

  await new Promise<void>((resolve) => server.listen(options.port, host, resolve));
  const { port } = server.address() as AddressInfo;
  return {
    endpoint: `http://${host}:${port}`,
    objectCount: () => objects.size,
    advanceClock: (ms) => {
      clockOffset += ms;
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
