import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment schema. Parsed once at import time so a misconfigured deployment
 * fails immediately with an actionable message rather than throwing
 * "secretOrPrivateKey must have a value" on the first login attempt.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required (see server/.env.example)'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  /** Origin pincode the shipping engine calculates distance/zone from. */
  WAREHOUSE_PINCODE: z
    .string()
    .regex(/^[1-9][0-9]{5}$/, 'WAREHOUSE_PINCODE must be a 6-digit Indian pincode')
    .default('110001'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    console.error(
      `\n[config] Invalid environment configuration:\n${details}\n\n` +
        `Copy server/.env.example to server/.env and fill in the values.\n`,
    );
    process.exit(1);
  }

  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

/** Allowed CORS origins, from a comma-separated CLIENT_URL. */
export const allowedOrigins = env.CLIENT_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
