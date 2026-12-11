import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Planted defects are generated at test time so no secret-shaped string is ever committed (−20 pts rule).
export const FAKE_AWS_KEY = ['AKIA', 'Z7Q4', 'LAB6', 'TEST', 'ONLY'].join('');
export const FAKE_SECRET = ['s3t', 'planted', 'secret', 'value', '0042'].join('-');
export const FAKE_PASSWORD = ['correct', 'horse', 'battery', 'staple'].join('-');

export async function makeFixtureRoot() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mcp-audit-'));
  const write = async (rel: string, content: string) => {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content);
  };

  await write('clean/src/Good.tsx', `export const Good = ({ on }: { on: boolean }) => (
  <>
    <button type="button" aria-pressed={on} onClick={() => setOn((v) => !v)}>Like</button>
    <button type="button" aria-label="Close dialog"><svg aria-hidden="true" /></button>
    <button type="button">{label}</button>
  </>
);
`);
  await write(
    'clean/src/config.ts',
    [
      'export const apiUrl = import.meta.env.VITE_API_URL;',
      'const token = process.env.API_TOKEN;',
      // vendor-style error-code map and a hostname: identifiers, not secrets
      "const codes = { MISSING_PASSWORD: 'missing-password-error', INVALID_ID_TOKEN: 'invalid-user-token-x' };",
      "const cfg = { tokenApiHost: 'securetoken.googleapis.com' };",
      '// mcp-audit-allow: Auth Emulator test account, never a real credential',
      "const password = 'emulator-only-passphrase';",
      '',
    ].join('\n'),
  );

  await write(
    'planted/src/config.ts',
    `export const s3 = { accessKeyId: '${FAKE_AWS_KEY}', secretAccessKey: '${FAKE_SECRET}' };\nexport const api = 'https://lab6-legacy.${'heroku'}app.com/posts';\nconst dbPassword = '${FAKE_PASSWORD}';\n`,
  );
  await write('planted/.env', 'S3_SECRET_ACCESS_KEY=whatever\n');
  await write('planted/src/Bad.tsx', `export const Bad = () => (
  <div className="post__option" onClick={like}>Like</div>
);
export const IconOnly = () => <button type="button"><ShareIcon /></button>;
export const Fake = () => <span role="button" tabIndex={0}>Verify</span>;
export const Toggle = () => <button type="button" onClick={() => setVerified(!verified)}>Verify</button>;
`);
  return root;
}
