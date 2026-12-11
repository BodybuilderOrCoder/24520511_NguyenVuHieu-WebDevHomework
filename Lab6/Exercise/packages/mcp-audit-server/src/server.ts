import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import { ToolInputError } from './lib/files.ts';
import { scanEnvLeaks } from './tools/envLeaks.ts';
import { auditWcagButtons } from './tools/wcagButtons.ts';

const DirInput = z.object({
  dir: z.string().min(1).max(260).describe('Directory to scan, relative to the audit root (e.g. "apps/web/src")'),
});

const LeakOutput = z.object({
  scannedFiles: z.number().int(),
  findings: z.array(z.object({ file: z.string(), line: z.number().int(), rule: z.string(), excerpt: z.string() })),
  clean: z.boolean(),
});

const WcagOutput = z.object({
  scannedFiles: z.number().int(),
  violations: z.array(z.object({ file: z.string(), line: z.number().int(), rule: z.string(), element: z.string() })),
  clean: z.boolean(),
});

const text = (value: string) => [{ type: 'text' as const, text: value }];

/**
 * Expected failures become recoverable error frames (`isError: true`) so the host LLM can read the reason
 * and retry — the server process never crashes on bad input. Unexpected errors are logged to stderr only.
 */
function failure(err: unknown) {
  if (!(err instanceof ToolInputError)) console.error('[mcp-audit-server] unexpected error', err);
  const message = err instanceof Error ? err.message : String(err);
  return { isError: true, content: text(`Scan failed: ${message}`) };
}

/**
 * Sprint 3 / Ex 2.1 — MCP v2 server for web developers. One factory serves both transports
 * (stdio and Streamable HTTP), so the tool contract cannot drift between them.
 */
export function createAuditServer({ root }: { root: string }) {
  const server = new McpServer({ name: 'mcp-audit-server', version: '2.0.0' });

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check for leaked secrets',
      description:
        'Scans a directory for hardcoded API keys, private keys, credential-bearing URLs, dead Heroku endpoints and .env files that git would commit. Read-only. Secrets are masked in the result.',
      inputSchema: DirInput,
      outputSchema: LeakOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      console.error(`[mcp-audit-server] check_env_leaks ${dir}`);
      try {
        const result = await scanEnvLeaks(root, dir);
        const summary = result.clean
          ? `Clean: 0 leaked credentials in ${result.scannedFiles} files.`
          : `${result.findings.length} potential leak(s): ${result.findings.map((f) => `${f.file}:${f.line} ${f.rule}`).join('; ')}`;
        return { isError: !result.clean, content: text(summary), structuredContent: result };
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit interactive elements (WCAG 2.2)',
      description:
        'Parses JSX/TSX (TypeScript AST) and reports clickable <div>/<span>, role="button" on non-buttons, <button> without an accessible name and toggle buttons without aria-pressed. Read-only.',
      inputSchema: DirInput,
      outputSchema: WcagOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      console.error(`[mcp-audit-server] audit_wcag_buttons ${dir}`);
      try {
        const result = await auditWcagButtons(root, dir);
        const summary = result.clean
          ? `Clean: 0 WCAG button violations in ${result.scannedFiles} components.`
          : `${result.violations.length} violation(s): ${result.violations.map((v) => `${v.file}:${v.line} ${v.rule}`).join('; ')}`;
        return { isError: !result.clean, content: text(summary), structuredContent: result };
      } catch (err) {
        return failure(err);
      }
    },
  );

  return server;
}
