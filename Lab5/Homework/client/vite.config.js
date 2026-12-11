import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // One .env for client and server lives in Lab5/Homework; Vite only exposes the VITE_* lines.
  envDir: fileURLToPath(new URL('..', import.meta.url)),
  // Must match CLIENT_ORIGIN on the API (CORS allow-list): http://localhost:5173
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.js'],
  },
});
