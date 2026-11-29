import path from 'path';
import { z } from 'zod';
import dotenv from 'dotenv';
import fs from 'fs';

function findProjectRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    if (
      fs.existsSync(path.join(dir, '.env.example')) ||
      (fs.existsSync(path.join(dir, 'docs')) && fs.existsSync(path.join(dir, 'AGENTS.md')))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(__dirname, '../../..');
}

export const PROJECT_ROOT = findProjectRoot();

// Load .env from project root without overriding explicit process env vars (e.g., in tests)
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().min(1).default('127.0.0.1'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_PATH: z.string().min(1).default('./data/liveconnect.sqlite'),
  UPLOAD_DIR: z.string().min(1).default('./data/uploads'),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().default(100),
  GOOGLE_APPS_SCRIPT_URL: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .refine((v) => !v || v.startsWith('https://'), {
      message: 'GOOGLE_APPS_SCRIPT_URL must use https:// when configured.',
    }),
  GOOGLE_APPS_SCRIPT_TOKEN: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined)),
  QUESTION_SYNC_INTERVAL_SECONDS: z.coerce.number().int().positive().default(15),
  LIBREOFFICE_PATH: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined)),
});

function loadConfig() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('❌ Invalid environment configuration:');
    result.error.issues.forEach((issue) => {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    });
    process.exit(1);
  }
  return result.data;
}

export const config = loadConfig();

function resolveFromRoot(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(PROJECT_ROOT, p);
}

export const UPLOAD_DIR = resolveFromRoot(config.UPLOAD_DIR);
export const DATABASE_PATH = resolveFromRoot(config.DATABASE_PATH);
export const MAX_UPLOAD_BYTES = config.MAX_UPLOAD_MB * 1024 * 1024;

export function ensureDirectories() {
  [path.dirname(DATABASE_PATH), UPLOAD_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}
