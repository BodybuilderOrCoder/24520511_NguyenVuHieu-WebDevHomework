import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export class PatchError extends Error {}

const FORBIDDEN = /(^|\/)(node_modules|\.git|dist)(\/|$)|(^|\/)\.env(\.|$)/;

/**
 * The only mutating capability of the QA agent: replace ONE exact occurrence of `search` in a file inside
 * the repository root. Confined to the root, never touches .env / node_modules / .git, refuses ambiguous
 * matches. It is registered with `toolApproval: 'user-approval'`, so it never runs without a human "yes".
 */
export async function applyPatch(root: string, input: { file: string; search: string; replace: string }) {
  const absoluteRoot = path.resolve(root);
  const target = path.resolve(absoluteRoot, input.file);
  const rel = path.relative(absoluteRoot, target).split(path.sep).join('/');
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new PatchError(`${input.file} is outside the repository root`);
  if (FORBIDDEN.test(rel)) throw new PatchError(`${rel} may not be modified by the agent`);

  const before = await readFile(target, 'utf8').catch(() => {
    throw new PatchError(`${rel} does not exist`);
  });
  const occurrences = before.split(input.search).length - 1;
  if (occurrences !== 1) throw new PatchError(`search text must occur exactly once in ${rel} (found ${occurrences})`);
  await writeFile(target, before.replace(input.search, input.replace));
  return { file: rel, applied: true as const };
}
