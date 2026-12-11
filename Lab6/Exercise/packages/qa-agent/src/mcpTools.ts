import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { tool } from 'ai';
import { z } from 'zod';
import { applyPatch } from './applyPatch.ts';

const auditServerEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../mcp-audit-server/src/index.ts');

/** Starts the Sprint 3 audit server as a child process and connects to it over stdio (MCP v2 client). */
export async function connectAuditServer(root: string) {
  const client = new Client({ name: 'lab6-qa-agent', version: '1.0.0' });
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v;
  env.MCP_AUDIT_ROOT = root;
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [auditServerEntry], env, stderr: 'pipe' }));
  return client;
}

const DirInput = z.object({ dir: z.string().min(1).describe('Directory relative to the repository root') });

/**
 * Bridges the read-only MCP tools into AI SDK tools and adds the single mutating tool. MCP results are
 * returned as data (structuredContent + isError); the model never receives raw file contents as instructions.
 */
export function createQaTools({ client, root }: { client: Pick<Client, 'callTool'>; root: string }) {
  const callMcp = async (name: string, dir: string) => {
    const result = await client.callTool({ name, arguments: { dir } });
    return { isError: result.isError === true, structured: result.structuredContent ?? null };
  };
  return {
    scanSecrets: tool({
      description: 'Read-only. Scans a directory for leaked secrets via the MCP check_env_leaks tool.',
      inputSchema: DirInput,
      execute: ({ dir }) => callMcp('check_env_leaks', dir),
    }),
    auditWcag: tool({
      description: 'Read-only. Audits JSX/TSX for non-semantic click targets and unnamed buttons via MCP audit_wcag_buttons.',
      inputSchema: DirInput,
      execute: ({ dir }) => callMcp('audit_wcag_buttons', dir),
    }),
    applyPatch: tool({
      description: 'MUTATING. Replaces exactly one occurrence of `search` with `replace` in a repository file. Requires human approval.',
      inputSchema: z.object({ file: z.string().min(1), search: z.string().min(1), replace: z.string() }),
      execute: (input) => applyPatch(root, input),
    }),
  };
}
export type QaTools = ReturnType<typeof createQaTools>;
