import path from 'node:path';
import { isGitIgnored, lineOf, readText, resolveInsideRoot, toPosix, walkFiles } from '../lib/files.ts';

export interface LeakFinding {
  file: string;
  line: number;
  rule: string;
  excerpt: string;
}

const RULES: { rule: string; pattern: RegExp }[] = [
  { rule: 'aws-access-key-id', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { rule: 'private-key-block', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { rule: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { rule: 'github-token', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g },
  { rule: 'stripe-live-key', pattern: /\bsk_live_[0-9A-Za-z]{16,}\b/g },
  { rule: 'cloudinary-url', pattern: /cloudinary:\/\/\d+:[A-Za-z0-9_-]+@[a-z0-9-]+/g },
  { rule: 'mongodb-uri-with-password', pattern: /mongodb(?:\+srv)?:\/\/[^:\s'"`/]+:[^@\s'"`]+@[^\s'"`]+/g },
  { rule: 'heroku-endpoint', pattern: /\b[a-z0-9-]+\.herokuapp\.com\b/gi },
  {
    rule: 'hardcoded-secret-assignment',
    pattern: /\b[A-Za-z0-9_]*(?:secret|api[_-]?key|access[_-]?key|token|password)[A-Za-z0-9_]*\s*[:=]\s*['"`]([^'"`\s]{16,})['"`]/gi,
  },
];

// Values that are obviously not credentials (templates, env lookups, test placeholders).
const PLACEHOLDER = /example|placeholder|changeme|not[-_]?real|dummy|your[-_]|xxxx|\$\{|process\.env|import\.meta\.env|<[^>]+>/i;
// ALL_CAPS keys are enum / error-code maps (`MISSING_PASSWORD: 'missing-password'` in the Firebase bundle),
// and a hostname is an address, not a credential.
const ENUM_KEY = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\s*[:=]/;
const HOSTNAME = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/;
// Explicit, reviewable exemption on the same or the previous line (like `gitleaks:allow`), with a reason.
const ALLOW_MARKER = /mcp-audit-allow:\s*\S/;

const TEXT_FILE = /\.(?:[cm]?[jt]sx?|json|ya?ml|md|html|txt|toml|ini|cfg|conf|properties|sh|ps1)$/i;
const DOTENV = /^\.env(?:\..+)?$/;
const DOTENV_TEMPLATE = /^\.env\.(?:example|sample|template)$/;

/** Masks a secret so the tool never echoes a usable credential back into a model context. */
const mask = (value: string) => (value.length <= 8 ? '****' : `${value.slice(0, 4)}…(${value.length} chars)`);

export async function scanEnvLeaks(root: string, dir: string) {
  const target = await resolveInsideRoot(root, dir);
  const findings: LeakFinding[] = [];
  let scannedFiles = 0;

  for await (const file of walkFiles(target, (name) => TEXT_FILE.test(name) || DOTENV.test(name))) {
    const name = path.basename(file);
    const rel = toPosix(path.relative(root, file));

    if (DOTENV.test(name) && !DOTENV_TEMPLATE.test(name)) {
      // A real .env is fine locally only when git ignores it; its content is never read.
      if (!isGitIgnored(file)) findings.push({ file: rel, line: 1, rule: 'env-file-not-gitignored', excerpt: `${name} would be committed` });
      continue;
    }

    const text = await readText(file);
    if (text === null) continue;
    scannedFiles += 1;
    for (const { rule, pattern } of RULES) {
      for (const match of text.matchAll(pattern)) {
        const value = match[1] ?? match[0];
        if (rule === 'hardcoded-secret-assignment' && (PLACEHOLDER.test(match[0]) || ENUM_KEY.test(match[0]) || HOSTNAME.test(value))) continue;
        const line = lineOf(text, match.index);
        const lines = text.split('\n');
        if (ALLOW_MARKER.test(lines[line - 1] ?? '') || ALLOW_MARKER.test(lines[line - 2] ?? '')) continue;
        findings.push({ file: rel, line, rule, excerpt: mask(value) });
      }
    }
  }
  return { scannedFiles, findings, clean: findings.length === 0 };
}
