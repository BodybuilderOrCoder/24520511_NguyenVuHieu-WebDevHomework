// Sprint 2 "Zero Bundle Leaks": after `vite build`, fail if any server-only secret (by name or by value)
// or a known credential pattern appears in the shipped client bundle.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(webDir, 'dist');
const envFile = path.resolve(webDir, '../../.env');

const SERVER_ONLY = ['S3_SECRET_ACCESS_KEY', 'S3_ACCESS_KEY_ID', 'PUSHER_SECRET', 'AI_GATEWAY_API_KEY', 'MONGODB_URI', 'CLOUDINARY_API_SECRET'];
const PATTERNS = [
  ['AWS access key id', /AKIA[0-9A-Z]{16}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Heroku endpoint', /[a-z0-9-]+\.herokuapp\.com/i],
  ['MongoDB connection string', /mongodb(\+srv)?:\/\/[^\s'"]+/],
];

const env = {};
try {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2];
  }
} catch {
  // no .env (CI without secrets) — name and pattern checks still run
}
const secretValues = SERVER_ONLY.map((name) => [name, env[name]]).filter(([, v]) => v && v.length >= 8);

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(js|css|html|map|json|txt|svg)$/.test(entry)) files.push(full);
  }
};
walk(distDir);

const findings = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const rel = path.relative(webDir, file);
  for (const name of SERVER_ONLY) if (text.includes(name)) findings.push(`${rel}: server-only variable name ${name}`);
  for (const [name, value] of secretValues) if (text.includes(value)) findings.push(`${rel}: value of ${name}`);
  for (const [label, re] of PATTERNS) if (re.test(text)) findings.push(`${rel}: ${label}`);
}

if (findings.length) {
  console.error(`Bundle leak check FAILED (${findings.length}):\n  ${findings.join('\n  ')}`);
  process.exit(1);
}
console.log(`Bundle leak check passed: ${files.length} files, ${SERVER_ONLY.length} server-only names, ${secretValues.length} secret values, ${PATTERNS.length} patterns — 0 findings`);
