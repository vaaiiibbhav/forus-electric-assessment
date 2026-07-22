/**
 * Runs before any test module is evaluated, so `config/env.ts` sees a valid
 * environment when it parses at import time.
 *
 * MONGO_URI is a placeholder: tests connect to an in-memory server created in
 * `setupTestDb()`, never to this value.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-value-that-is-long-enough-to-pass-validation';
process.env.JWT_EXPIRES_IN = '1h';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/placeholder';
process.env.CLIENT_URL = 'http://localhost:5173';
