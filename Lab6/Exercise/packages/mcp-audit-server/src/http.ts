// Streamable HTTP transport (spec 2026-07-28). Security rules from Ex 2.1 / Slide 26:
//  - listen on 127.0.0.1 only (never 0.0.0.0);
//  - reject a foreign Host header (DNS rebinding) and a foreign Origin header with HTTP 403.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { auditRoot } from './root.ts';
import { createAuditServer } from './server.ts';

function toWebRequest(req: IncomingMessage, port: number): Request {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
    else if (value !== undefined) headers.set(key, value);
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const init: RequestInit & { duplex?: 'half' } = { method: req.method ?? 'GET', headers };
  if (hasBody) {
    init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
    init.duplex = 'half';
  }
  return new Request(`http://127.0.0.1:${port}${req.url ?? '/'}`, init);
}

async function sendWebResponse(res: ServerResponse, response: Response) {
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (!response.body) return res.end();
  for await (const chunk of response.body) res.write(chunk);
  res.end();
}

export async function startHttpServer({ root = auditRoot, port = 3333, allowedOrigins = localhostAllowedOrigins() } = {}) {
  const handler = createMcpHandler(() => createAuditServer({ root }));
  const server = createServer(async (req, res) => {
    const actualPort = (server.address() as AddressInfo).port;
    const request = toWebRequest(req, actualPort);
    const rejected = hostHeaderValidationResponse(request, localhostAllowedHostnames()) ?? originValidationResponse(request, allowedOrigins);
    if (rejected) {
      console.error(`[mcp-audit-server] 403 host=${req.headers.host ?? ''} origin=${req.headers.origin ?? ''}`);
      return sendWebResponse(res, rejected);
    }
    const path = new URL(request.url).pathname;
    if (path !== '/mcp') return sendWebResponse(res, new Response('Not found', { status: 404 }));
    try {
      await sendWebResponse(res, await handler.fetch(request));
    } catch (err) {
      console.error('[mcp-audit-server] http error', err);
      if (!res.headersSent) res.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  console.error(`[mcp-audit-server] Streamable HTTP on http://${address.address}:${address.port}/mcp`);
  return {
    address,
    close: async () => {
      await handler.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

if (import.meta.main) await startHttpServer({ port: Number(process.env.MCP_HTTP_PORT ?? 3333) });
