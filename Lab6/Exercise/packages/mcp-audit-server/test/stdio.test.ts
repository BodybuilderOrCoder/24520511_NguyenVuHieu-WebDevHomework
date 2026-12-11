import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeFixtureRoot } from './planted.ts';

const entry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.ts');
let root: string;
let client: Client;
const transportErrors: Error[] = [];

beforeAll(async () => {
  root = await makeFixtureRoot();
  client = new Client({ name: 'stdio-test', version: '1.0.0' });
  client.onerror = (err) => transportErrors.push(err);
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env: { ...process.env, MCP_AUDIT_ROOT: root } as Record<string, string>, stderr: 'pipe' }));
});
afterAll(() => client?.close());

describe('MCP v2 server over stdio (Ex 2.1 / Sprint 3)', () => {
  it('registers both tools with input + output schemas and read-only annotations', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks']);
    for (const tool of tools) {
      expect(tool.inputSchema.required).toEqual(['dir']);
      expect(tool.outputSchema?.properties).toHaveProperty('clean');
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
  });

  it('clean directory → isError false with structuredContent', async () => {
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { dir: 'clean' } });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ clean: true, violations: [] });
  });

  it('planted secret → isError true AND structuredContent with the findings', async () => {
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'planted' } });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ clean: false });
    expect((result.structuredContent as { findings: unknown[] }).findings.length).toBeGreaterThanOrEqual(5);
  });

  it('planted unlabelled button → isError true', async () => {
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { dir: 'planted' } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('button-without-accessible-name');
  });

  it('path traversal and invalid input are error frames, and the process keeps serving', async () => {
    const escape = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '../../..' } });
    expect(escape).toMatchObject({ isError: true });
    expect(JSON.stringify(escape.content)).toContain('outside the audit root');
    const invalid = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 42 } });
    expect(invalid.isError).toBe(true);
    const again = await client.callTool({ name: 'check_env_leaks', arguments: { dir: 'clean' } });
    expect(again.isError).toBeFalsy();
    expect(transportErrors).toEqual([]);
  });
});

describe('stdout discipline', () => {
  it('every stdout line is a JSON-RPC 2.0 frame; logs only reach stderr', async () => {
    const child = spawn(process.execPath, [entry], { env: { ...process.env, MCP_AUDIT_ROOT: root } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => (stdout += c));
    child.stderr.on('data', (c) => (stderr += c));
    await new Promise((r) => setTimeout(r, 1500));
    child.stdin.write('{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n');
    child.stdin.write('this is not json\n');
    await new Promise((r) => setTimeout(r, 800));
    child.kill();

    const lines = stdout.split('\n').filter((l) => l.trim());
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    expect(stderr).toContain('[mcp-audit-server] stdio ready');
  });
});
