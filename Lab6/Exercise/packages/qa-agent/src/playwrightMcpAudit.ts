// Sprint 3 "Browser Verification": drive the official Playwright MCP server over MCP stdio (the same way a
// coding agent would), snapshot the live Sprint 1 feed and audit its accessibility tree.
//   node src/playwrightMcpAudit.ts [url] [--out docs/evidence/sprint3]
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { auditAriaSnapshot } from './snapshotAudit.ts';
import { exerciseRoot } from './run.ts';

const textOf = (result: { content?: unknown }) =>
  (Array.isArray(result.content) ? result.content : [])
    .map((c: unknown) => (typeof c === 'object' && c !== null && 'text' in c ? String((c as { text: unknown }).text) : ''))
    .join('\n');

export async function playwrightMcpSnapshot(url: string) {
  // The package only exports its main entry; cli.js sits next to it.
  const cli = path.join(path.dirname(createRequire(import.meta.url).resolve('@playwright/mcp')), 'cli.js');
  const browser = process.env.PW_CHANNEL ?? 'chrome';
  const client = new Client({ name: 'lab6-a11y-audit', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [cli, '--headless', '--isolated', '--browser', browser || 'chromium'], stderr: 'pipe' }),
  );
  try {
    const { tools } = await client.listTools();
    const navigate = await client.callTool({ name: 'browser_navigate', arguments: { url } });
    if (navigate.isError) throw new Error(`browser_navigate failed: ${textOf(navigate)}`);
    await client.callTool({ name: 'browser_wait_for', arguments: { text: 'Evidence feed' } });
    const snapshot = textOf(await client.callTool({ name: 'browser_snapshot', arguments: {} }));
    return { toolNames: tools.map((t) => t.name), snapshot, report: auditAriaSnapshot(snapshot) };
  } finally {
    await client.callTool({ name: 'browser_close', arguments: {} }).catch(() => undefined);
    await client.close();
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/';
  const outIndex = args.indexOf('--out');
  const { toolNames, snapshot, report } = await playwrightMcpSnapshot(url);
  console.log(`Playwright MCP tools used: browser_navigate, browser_wait_for, browser_snapshot (server exposes ${toolNames.length})`);
  console.log(JSON.stringify(report, null, 2));
  if (outIndex >= 0) {
    const outDir = path.resolve(exerciseRoot, args[outIndex + 1] ?? 'docs/evidence/sprint3');
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'playwright-mcp-snapshot.yml'), snapshot);
    await writeFile(path.join(outDir, 'playwright-mcp-report.json'), `${JSON.stringify({ url, report }, null, 2)}\n`);
  }
  if (report.unnamedButtons.length > 0 || report.unnamedImages.length > 0) process.exit(1);
}
