import fs from 'node:fs';
import path from 'node:path';
import { TestDataError } from '@errors/FrameworkErrors';

/** Create a folder (and parents) if it does not exist. */
export function ensureDir(dir: string): string {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Read and parse a JSON file, with a helpful error instead of a raw SyntaxError. */
export function readJson<T>(filePath: string): T {
  if (!fs.existsSync(filePath)) throw new TestDataError(`JSON file not found: ${filePath}`);
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch (error) {
    throw new TestDataError(`Invalid JSON in ${filePath}`, { cause: error });
  }
}

/** Write pretty JSON, creating the folder first. */
export function writeJson(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

/** Read a CSV with a header row into objects (simple CSV: no quoted commas). */
export function readCsv(filePath: string): Record<string, string>[] {
  const [header, ...rows] = fs.readFileSync(filePath, 'utf8').trim().split(/\r?\n/);
  if (!header) return [];
  const keys = header.split(',').map((k) => k.trim());
  return rows.map((row) => {
    const values = row.split(',');
    return Object.fromEntries(keys.map((key, i) => [key, (values[i] ?? '').trim()]));
  });
}

/** True if `filePath` exists and was modified less than `maxAgeMs` ago (used to reuse auth state). */
export function isFresh(filePath: string, maxAgeMs: number): boolean {
  return fs.existsSync(filePath) && Date.now() - fs.statSync(filePath).mtimeMs < maxAgeMs;
}
