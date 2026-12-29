import { randomInt, randomUUID } from 'node:crypto';

/**
 * Random test-data helpers without extra dependencies (no faker needed).
 * Every value that must be unique also embeds a run id + worker index,
 * so two parallel workers (or two CI shards) can never collide.
 */
const FIRST_NAMES = ['Aarav', 'Priya', 'Liam', 'Olivia', 'Noah', 'Emma', 'Ravi', 'Sara', 'Mateo', 'Yuki'] as const;
const LAST_NAMES = ['Sharma', 'Smith', 'Garcia', 'Khan', 'Brown', 'Tanaka', 'Rossi', 'Nair', 'Müller', 'Silva'] as const;

/** One id per test run (per process). CI can pin it: RUN_ID=$GITHUB_RUN_ID. */
export const RUN_ID = process.env.RUN_ID ?? Date.now().toString(36);

export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() needs a non-empty array');
  return items[randomInt(items.length)] as T;
}

export const randomNumber = (min: number, max: number): number => randomInt(min, max + 1);

export const randomFirstName = (): string => pick(FIRST_NAMES);
export const randomLastName = (): string => pick(LAST_NAMES);
export const randomPostalCode = (): string => String(randomNumber(10000, 99999));
export const shortId = (): string => randomUUID().slice(0, 8);

/**
 * Unique, readable value: `<prefix>-<runId>-w<worker>-<random>`.
 * The worker part comes from TEST_PARALLEL_INDEX, which Playwright sets in every worker.
 */
export function uniqueValue(prefix: string): string {
  const worker = process.env.TEST_PARALLEL_INDEX ?? '0';
  return `${prefix}-${RUN_ID}-w${worker}-${shortId()}`;
}
