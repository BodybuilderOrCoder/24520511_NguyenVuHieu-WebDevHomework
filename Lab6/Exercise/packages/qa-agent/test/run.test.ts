import { describe, expect, it } from 'vitest';
import { runQaAgent } from '../src/run.ts';

// End-to-end through the REAL MCP audit server over stdio, with the offline scripted model.
describe('self-healing QA run (Ex 2.2): detect → inspect → propose → human decides', () => {
  it('denied: the planted clickable <div> stays untouched and the resumed turn keeps its history', async () => {
    const lines: string[] = [];
    const result = await runQaAgent({ decide: async () => false, log: (l) => lines.push(l) });
    expect(result.file).toContain('<div className="post__option" onClick={onLike}>');
    expect(lines.join('\n')).toMatch(/→ scanSecrets[\s\S]*→ auditWcag[\s\S]*→ applyPatch[\s\S]*DENIED/);
    // Regression: resuming after the approval answer must not repeat the audit (history was lost before).
    expect(lines.filter((l) => l.startsWith('  → scanSecrets'))).toHaveLength(1);
    expect(lines.filter((l) => l.startsWith('  → auditWcag'))).toHaveLength(1);
  });

  it('approved: only after the "yes" is the opening tag rewritten to a native button', async () => {
    const asked: string[] = [];
    const result = await runQaAgent({ decide: async ({ toolName }) => (asked.push(toolName), true), log: () => {} });
    expect(asked).toEqual(['applyPatch']);
    expect(result.file).toContain('<button type="button" className="post__option" onClick={onLike}>Like</button>');
    expect(result.file).not.toContain('</div>');
  });
});
