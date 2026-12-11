import { describe, expect, it } from 'vitest';
import { ToolInputError } from '../src/lib/files.ts';
import { scanEnvLeaks } from '../src/tools/envLeaks.ts';
import { auditWcagButtons } from '../src/tools/wcagButtons.ts';
import { FAKE_AWS_KEY, FAKE_SECRET, makeFixtureRoot } from './planted.ts';

describe('check_env_leaks logic', () => {
  it('detects the planted AWS key, hardcoded secret, Heroku URL and an un-ignored .env — with masked excerpts', async () => {
    const root = await makeFixtureRoot();
    const result = await scanEnvLeaks(root, 'planted');
    expect(result.clean).toBe(false);
    expect(result.findings.map((f) => f.rule).sort()).toEqual(
      // incl. a plain passphrase without digits: the identifier filters must not hide it
      ['aws-access-key-id', 'env-file-not-gitignored', 'hardcoded-secret-assignment', 'hardcoded-secret-assignment', 'hardcoded-secret-assignment', 'heroku-endpoint'].sort(),
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(FAKE_AWS_KEY);
    expect(serialized).not.toContain(FAKE_SECRET);
    expect(result.findings.find((f) => f.rule === 'aws-access-key-id')).toMatchObject({ file: 'planted/src/config.ts', line: 1 });
  });

  it('reports a clean tree for env lookups, ALL_CAPS error-code maps, hostnames and allow-marked test credentials', async () => {
    const root = await makeFixtureRoot();
    expect(await scanEnvLeaks(root, 'clean')).toMatchObject({ clean: true, findings: [] });
  });

  it('refuses directories outside the root and missing directories', async () => {
    const root = await makeFixtureRoot();
    await expect(scanEnvLeaks(root, '../..')).rejects.toBeInstanceOf(ToolInputError);
    await expect(scanEnvLeaks(root, 'C:/Windows')).rejects.toThrow(/outside the audit root|does not exist/);
    await expect(scanEnvLeaks(root, 'nope')).rejects.toThrow('does not exist');
  });
});

describe('audit_wcag_buttons logic (TypeScript AST)', () => {
  it('flags clickable div, icon-only unnamed button, role=button span and toggle without aria-pressed', async () => {
    const root = await makeFixtureRoot();
    const result = await auditWcagButtons(root, 'planted');
    expect(result.clean).toBe(false);
    expect(result.violations.map((v) => [v.line, v.rule])).toEqual([
      [2, 'clickable-non-interactive-element'],
      [4, 'button-without-accessible-name'],
      [5, 'role-button-not-native'],
      [6, 'toggle-without-aria-pressed'],
    ]);
    // whole element (both tags) so a fixer never leaves a mismatched closing tag
    expect(result.violations[0]?.element).toBe('<div className="post__option" onClick={like}>Like</div>');
  });

  it('accepts text buttons, aria-label icon buttons, expression labels and aria-pressed toggles', async () => {
    const root = await makeFixtureRoot();
    expect(await auditWcagButtons(root, 'clean')).toMatchObject({ clean: true, scannedFiles: 1 });
  });
});
