#!/usr/bin/env node
// stdio transport: stdout carries JSON-RPC frames ONLY. Every diagnostic goes to stderr (console.error);
// lint forbids console.log/info in this package.
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { auditRoot } from './root.ts';
import { createAuditServer } from './server.ts';

const server = createAuditServer({ root: auditRoot });
await server.connect(new StdioServerTransport());
console.error(`[mcp-audit-server] stdio ready · root ${auditRoot}`);
