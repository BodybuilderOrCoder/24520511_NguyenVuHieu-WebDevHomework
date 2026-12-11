// `npm run dev` — whole offline stack in one terminal. Ctrl+C stops everything.
import { URLS, startStack } from './stack.mjs';

process.env.STACK_VERBOSE ??= '1';
const stack = await startStack({ web: 'dev' });
console.log(`\nLab 6 stack ready:\n  web      ${URLS.web}\n  api      ${URLS.api}\n  storage  ${URLS.storage} (SigV4 presigned PUT only)\n  auth     ${URLS.emulator} (Firebase Auth Emulator)\n`);
const stop = () => {
  stack.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
