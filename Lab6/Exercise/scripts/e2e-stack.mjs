// Playwright webServer entry: the offline stack serving the BUILT web bundle (vite preview).
import { startStack } from './stack.mjs';

const stack = await startStack({ web: 'preview' });
console.log('Lab 6 e2e stack ready');
const stop = () => {
  stack.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
