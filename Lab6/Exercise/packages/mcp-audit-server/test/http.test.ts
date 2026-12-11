import { request } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHttpServer } from '../src/http.ts';
import { makeFixtureRoot } from './planted.ts';

let server: Awaited<ReturnType<typeof startHttpServer>>;
let url: string;

beforeAll(async () => {
  server = await startHttpServer({ root: await makeFixtureRoot(), port: 0 });
  url = `http://127.0.0.1:${server.address.port}/mcp`;
});
afterAll(() => server?.close());

const post = (headers: Record<string, string>) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });

describe('Streamable HTTP transport security (Ex 2.1)', () => {
  it('binds to 127.0.0.1 only', () => {
    expect(server.address.address).toBe('127.0.0.1');
  });

  it('403 for a foreign Origin (cross-site / DNS-rebinding page)', async () => {
    const res = await post({ Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
  });

  it('403 for a foreign Host header (fetch drops custom Host, so use node:http)', async () => {
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(
        { host: '127.0.0.1', port: server.address.port, path: '/mcp', method: 'POST', headers: { Host: 'attacker.example', 'Content-Type': 'application/json' } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on('error', reject);
      req.end('{"jsonrpc":"2.0","id":1,"method":"tools/list"}');
    });
    expect(status).toBe(403);
  });

  it('serves the same tools to a real MCP client over Streamable HTTP', async () => {
    const client = new Client({ name: 'http-test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks']);
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'planted' } });
    expect(result.isError).toBe(true);
    await client.close();
  });
});
