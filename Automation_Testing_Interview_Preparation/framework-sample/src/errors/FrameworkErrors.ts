/**
 * Custom error hierarchy.
 * A typed error tells the reader of a failed report WHERE the problem is:
 * configuration, test data, the API under test, or the framework itself.
 */
export class FrameworkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name; // "ConfigError", "ApiError", ...
  }
}

/** Missing or invalid environment configuration. Fails fast before any test runs. */
export class ConfigError extends FrameworkError {}

/** Test data could not be found, parsed or built. */
export class TestDataError extends FrameworkError {}

/** An HTTP call returned an unexpected status or an invalid body. */
export class ApiError extends FrameworkError {
  constructor(
    message: string,
    readonly details: { method: string; url: string; status?: number; body?: string },
    options?: { cause?: unknown },
  ) {
    super(
      `${message}\n  ${details.method} ${details.url}` +
        (details.status !== undefined ? `\n  status: ${details.status}` : '') +
        (details.body ? `\n  body: ${details.body.slice(0, 500)}` : ''),
      options,
    );
  }
}

/** A retried operation still failed after the last attempt. */
export class RetryExhaustedError extends FrameworkError {
  constructor(
    readonly attempts: number,
    readonly lastError: unknown,
  ) {
    super(`Operation failed after ${attempts} attempt(s): ${String(lastError)}`, { cause: lastError });
  }
}
