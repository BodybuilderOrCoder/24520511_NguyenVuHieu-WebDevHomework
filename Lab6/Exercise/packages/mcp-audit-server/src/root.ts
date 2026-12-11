import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Audit root: MCP_AUDIT_ROOT, else the Lab 6 exercise folder this package lives in. */
export const auditRoot = path.resolve(process.env.MCP_AUDIT_ROOT ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..'));
