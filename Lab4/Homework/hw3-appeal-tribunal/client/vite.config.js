import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const shared = fileURLToPath(new URL('../../shared', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // `@shared` = Lab4/Homework/shared — the same validation rules the Express API imports.
  resolve: { alias: { '@shared': shared } },
  server: { port: 5175, strictPort: true, fs: { allow: ['.', shared] } },
  preview: { port: 5175, strictPort: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.js'],
  },
});
