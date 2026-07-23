import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Pin the MongoDB version mongodb-memory-server uses. Without a pin it picks a
 * default that varies by release, so different machines download different
 * binaries; fixing it keeps the in-memory server reproducible. 5.0 supports
 * everything the app uses ($expr, compound unique indexes); override with the
 * MONGOMS_VERSION env var to test against a newer server.
 */
process.env.MONGOMS_VERSION ??= '5.0.22';

/**
 * Force the binary cache to the home directory rather than a cwd-relative
 * `.cache`. mongodb-memory-server otherwise resolves the cache from the current
 * working directory, so `npm test` from the repo root and from `server/` look
 * in different places — one hits the cached binary, the other re-downloads and
 * stalls. `os.homedir()` keeps this portable, with no hard-coded path.
 */
process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(os.homedir(), '.cache', 'mongodb-binaries');

// Skip the md5 check on the downloaded archive — it adds a second network
// round trip to MongoDB's CDN for no benefit in a test-only download.
process.env.MONGOMS_MD5_CHECK ??= '0';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/**/*.test.ts'],
    // Sets NODE_ENV/JWT_SECRET before config/env.ts parses at import time.
    setupFiles: ['./src/__tests__/helpers/env.setup.ts'],
    // The first run downloads a MongoDB binary (~100 MB); later runs reuse the
    // cache and start in a second or two. The generous hook timeout only
    // matters on that first, uncached run.
    testTimeout: 30_000,
    hookTimeout: 300_000,
    // Each suite owns an in-memory Mongo instance; running files serially keeps
    // them from racing over the shared binary cache on that first download.
    fileParallelism: false,
  },
});
