import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // One .env for the whole exercise lives in Lab6/Exercise; Vite only exposes the VITE_* lines.
  envDir: fileURLToPath(new URL('../..', import.meta.url)),
  // Must match CLIENT_ORIGIN on the API and the object-store CORS allow-list.
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
