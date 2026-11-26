import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // First run downloads the MongoDB binary used by mongodb-memory-server.
    hookTimeout: 300_000,
    testTimeout: 20_000,
    fileParallelism: false,
  },
});
