import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  ARTIFACT_STORAGE_DIR: z.string().default('./storage/artifacts'),
  PLAYWRIGHT_HEADLESS: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),
  EXPLORATION_MAX_PAGES: z.coerce.number().int().min(1).max(15).default(5),
  EXPLORATION_TIMEOUT_MS: z.coerce.number().int().min(2000).max(60000).default(20000),
  ACTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  MAX_ACTIONS_PER_TEST: z.coerce.number().int().min(1).max(50).default(25),
  TEST_RUN_TIMEOUT_MS: z.coerce.number().int().min(10000).max(600000).default(180000),
  ALLOW_LOCAL_DEMO_TESTING: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  ALLOWED_LOCAL_ORIGINS: z.string().optional().default(''),
  SERVE_FRONTEND: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  SERVE_FRONTEND_ENABLED: raw.SERVE_FRONTEND ?? raw.NODE_ENV === 'production',
  FRONTEND_DIST_DIR: path.resolve(process.cwd(), '../frontend/dist'),
  ARTIFACT_STORAGE_ABS_DIR: path.resolve(process.cwd(), raw.ARTIFACT_STORAGE_DIR),
  ALLOWED_LOCAL_ORIGINS_LIST: raw.ALLOWED_LOCAL_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};

export function isGeminiConfigured(): boolean {
  return env.GEMINI_API_KEY.trim().length > 0;
}
