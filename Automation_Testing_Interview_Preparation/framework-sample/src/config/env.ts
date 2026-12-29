import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';
import { ConfigError } from '@errors/FrameworkErrors';

/**
 * Typed, validated configuration.
 *
 * Load order (first value wins, because dotenv never overrides an existing variable):
 *   1. real environment variables (CI secrets, `cross-env TEST_ENV=qa ...`)
 *   2. `.env`                      (personal local overrides, git-ignored)
 *   3. `env/.env.<TEST_ENV>`       (committed, non-secret defaults per environment)
 */
export const ENVIRONMENTS = ['dev', 'qa', 'staging'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

const projectRoot = path.resolve(__dirname, '..', '..');

const testEnv = (process.env.TEST_ENV ?? 'dev') as Environment;
if (!ENVIRONMENTS.includes(testEnv)) {
  throw new ConfigError(`TEST_ENV must be one of ${ENVIRONMENTS.join(', ')} but was "${process.env.TEST_ENV}"`);
}

const files = [path.join(projectRoot, '.env'), path.join(projectRoot, 'env', `.env.${testEnv}`)].filter((f) =>
  fs.existsSync(f),
);
dotenv.config({ path: files, quiet: true });

const schema = z.object({
  TEST_ENV: z.enum(ENVIRONMENTS).default('dev'),
  BASE_URL: z.url(),
  API_BASE_URL: z.url(),
  START_LOCAL_SERVER: z.stringbool().default(false),
  CUSTOMER_USERNAME: z.string().min(1),
  CUSTOMER_PASSWORD: z.string().min(1, 'CUSTOMER_PASSWORD is required (set it as a CI secret or in .env)'),
  ADMIN_USERNAME: z.string().min(1),
  ADMIN_PASSWORD: z.string().min(1, 'ADMIN_PASSWORD is required (set it as a CI secret or in .env)'),
  API_USERNAME: z.string().min(1),
  API_PASSWORD: z.string().min(1, 'API_PASSWORD is required (set it as a CI secret or in .env)'),
  WORKERS: z.coerce.number().int().positive().optional(),
  RETRIES: z.coerce.number().int().min(0).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  HEADLESS: z.stringbool().default(true),
  CI: z.stringbool().default(false),
});

const parsed = schema.safeParse({ ...process.env, TEST_ENV: testEnv });
if (!parsed.success) {
  throw new ConfigError(`Invalid configuration for TEST_ENV=${testEnv}:\n${z.prettifyError(parsed.error)}`);
}
const env = parsed.data;

export type UserRole = 'customer' | 'admin';
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/** The single object every other module reads. Never read process.env elsewhere. */
export const config = Object.freeze({
  env: env.TEST_ENV,
  isCI: env.CI,
  baseURL: env.BASE_URL,
  apiBaseURL: env.API_BASE_URL.replace(/\/$/, ''),
  startLocalServer: env.START_LOCAL_SERVER,
  headless: env.HEADLESS,
  workers: env.WORKERS,
  retries: env.RETRIES,
  logLevel: env.LOG_LEVEL,
  users: {
    customer: { username: env.CUSTOMER_USERNAME, password: env.CUSTOMER_PASSWORD },
    admin: { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD },
  } satisfies Record<UserRole, Credentials>,
  apiCredentials: { username: env.API_USERNAME, password: env.API_PASSWORD } satisfies Credentials,
  paths: {
    root: projectRoot,
    auth: path.join(projectRoot, '.auth'),
    reports: path.join(projectRoot, 'reports'),
  },
});

export type FrameworkConfig = typeof config;

/** Where the setup project stores the logged-in state of each role. */
export const storageStatePath = (role: UserRole): string => path.join(config.paths.auth, `${role}.json`);
