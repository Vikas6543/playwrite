import { RetryExhaustedError } from '@errors/FrameworkErrors';

export interface RetryOptions {
  /** Total attempts including the first one. */
  attempts?: number;
  /** Delay before the 2nd attempt; doubled after each failure (exponential back-off). */
  delayMs?: number;
  /** Return false to stop retrying immediately (e.g. a 4xx is not worth retrying). */
  shouldRetry?: (error: unknown) => boolean;
  onRetry?: (error: unknown, attempt: number) => void;
}

/**
 * Retry an async operation that can fail for a TRANSIENT reason
 * (network blip, 503 while a service warms up, eventual consistency).
 *
 * Use it for setup/teardown and API helpers, NOT to hide flaky UI assertions:
 * for the UI prefer web-first assertions, `expect.poll` or `expect(...).toPass()`.
 */
export async function retry<T>(operation: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { attempts = 3, delayMs = 250, shouldRetry = () => true, onRetry } = options;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !shouldRetry(error)) break;
      onRetry?.(error, attempt);
      await sleep(delayMs * 2 ** (attempt - 1));
    }
  }
  throw new RetryExhaustedError(attempts, lastError);
}

/** Internal back-off helper. Never use a fixed sleep to wait for the UI. */
export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
