import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/**/*.test.ts'],
    // Sets NODE_ENV/JWT_SECRET before config/env.ts parses at import time.
    setupFiles: ['./src/__tests__/helpers/env.setup.ts'],
    // mongodb-memory-server downloads a MongoDB binary on the very first run.
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // Each suite owns an in-memory Mongo instance; running files serially keeps
    // them from racing over the shared binary cache on that first download.
    fileParallelism: false,
  },
});
