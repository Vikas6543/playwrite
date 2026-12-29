import { config } from '@config/env';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
  /** Every line this logger (and its children) wrote; attached to the report on failure. */
  readonly lines: readonly string[];
  child(scope: string): Logger;
}

/**
 * Tiny structured logger without extra dependencies.
 * - respects LOG_LEVEL
 * - prefixes the worker number so parallel output stays readable
 * - buffers lines so a fixture can attach them to the report of a failed test
 */
export function createLogger(scope: string, level: LogLevel = config.logLevel, sink: string[] = []): Logger {
  const write = (lvl: LogLevel, message: string, data?: unknown): void => {
    const worker = process.env.TEST_PARALLEL_INDEX ?? '-';
    const suffix = data === undefined ? '' : ` ${safeJson(data)}`;
    const line = `${new Date().toISOString()} [w${worker}] ${lvl.toUpperCase().padEnd(5)} ${scope}: ${message}${suffix}`;
    sink.push(line);
    if (order[lvl] >= order[level]) {
      (lvl === 'error' ? console.error : console.log)(line);
    }
  };
  return {
    debug: (m, d) => write('debug', m, d),
    info: (m, d) => write('info', m, d),
    warn: (m, d) => write('warn', m, d),
    error: (m, d) => write('error', m, d),
    get lines() {
      return sink;
    },
    child: (child) => createLogger(`${scope}:${child}`, level, sink),
  };
}

function safeJson(data: unknown): string {
  try {
    return JSON.stringify(data, (key, value: unknown) =>
      /password|token|secret/i.test(key) ? '***' : value,
    );
  } catch {
    return String(data);
  }
}

/** Logger for code that runs outside a test (global setup, reporters, scripts). */
export const rootLogger = createLogger('framework');
