// Windows workaround: some editors/shells start Node with a lower-case drive letter (`c:\...`).
// Vitest then resolves its runner twice (`c:` vs `C:`) and every suite fails with
// "Cannot read properties of undefined (reading 'config')". Re-launch Vitest from a normalised cwd.
// npm workspaces hoist vitest to the Homework root, so resolve it instead of assuming ../node_modules.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const upperDrive = (p) => p.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitestDir = path.dirname(fileURLToPath(import.meta.resolve('vitest/package.json')));
const vitestBin = upperDrive(path.join(vitestDir, 'vitest.mjs'));
const cwd = upperDrive(process.cwd());

const { status } = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});
process.exit(status ?? 1);
