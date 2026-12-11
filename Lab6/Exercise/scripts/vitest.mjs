// Windows workaround (Lab 5): when Node starts with a lower-case drive letter (`c:\...`) Vitest resolves its
// runner twice (`c:` vs `C:`) and every suite fails. Re-launch the hoisted Vitest from a normalised cwd.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const upperDrive = (p) => p.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitestBin = upperDrive(fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url)));

const { status } = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd: upperDrive(process.cwd()),
  stdio: 'inherit',
});
process.exit(status ?? 1);
