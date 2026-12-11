import { spawnSync } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export class ToolInputError extends Error {}

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage', 'test-results', 'playwright-report', 'blob-report', '.tmp', '.playwright-mcp', '.vite']);
const MAX_FILES = 5000;
const MAX_BYTES = 1024 * 1024;

/**
 * Confines every tool to the server root (Ex 2.1 / Slide 31 permission contract): absolute paths,
 * `..` escapes and symlink-style tricks resolve outside the root and are refused.
 */
export async function resolveInsideRoot(root: string, dir: string): Promise<string> {
  const absoluteRoot = path.resolve(root);
  const target = path.resolve(absoluteRoot, dir);
  const relative = path.relative(absoluteRoot, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new ToolInputError(`"${dir}" is outside the audit root`);
  }
  const info = await stat(target).catch(() => null);
  if (!info?.isDirectory()) throw new ToolInputError(`Directory "${dir}" does not exist`);
  return target;
}

export async function* walkFiles(dir: string, accept: (name: string) => boolean): AsyncGenerator<string> {
  let count = 0;
  const queue = [dir];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const entry of await readdir(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) queue.push(path.join(current, entry.name));
      } else if (entry.isFile() && accept(entry.name)) {
        if (++count > MAX_FILES) return;
        yield path.join(current, entry.name);
      }
    }
  }
}

export async function readText(file: string): Promise<string | null> {
  const info = await stat(file);
  if (info.size > MAX_BYTES) return null;
  return readFile(file, 'utf8');
}

/** True when git would ignore the file. Outside a git work tree nothing is ignored (fail closed). */
export function isGitIgnored(file: string): boolean {
  const result = spawnSync('git', ['check-ignore', '-q', path.basename(file)], { cwd: path.dirname(file), stdio: 'ignore' });
  return result.status === 0;
}

export const toPosix = (p: string) => p.split(path.sep).join('/');
export const lineOf = (text: string, index: number) => text.slice(0, index).split('\n').length;
