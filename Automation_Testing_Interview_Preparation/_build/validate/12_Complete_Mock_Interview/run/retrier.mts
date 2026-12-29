export interface RetryOptions {
  attempts: number;                              // total tries, including the first one
  delayMs: number;                               // wait before the 2nd try
  backoffFactor?: number;                        // 2 = 200ms, 400ms, 800ms...
  retryIf?: (error: unknown) => boolean;         // decide which errors are worth retrying
}

export class RetryError extends Error {
  constructor(message: string, public readonly errors: unknown[]) {
    super(message);
    this.name = 'RetryError';
  }
}

export class Retrier {
  private readonly options: Required<RetryOptions>;

  constructor(options: RetryOptions) {
    if (options.attempts < 1) throw new RangeError('attempts must be >= 1');
    this.options = { backoffFactor: 1, retryIf: () => true, ...options };
  }

  async run<T>(action: (attempt: number) => Promise<T>): Promise<T> {
    const errors: unknown[] = [];
    let delay = this.options.delayMs;
    for (let attempt = 1; attempt <= this.options.attempts; attempt++) {
      try {
        return await action(attempt);
      } catch (error) {
        errors.push(error);
        const isLast = attempt === this.options.attempts;
        if (isLast || !this.options.retryIf(error)) break;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
        delay *= this.options.backoffFactor;
      }
    }
    throw new RetryError(`Failed after ${errors.length} attempt(s)`, errors);
  }
}

// ---- usage ----
class HttpError extends Error {
  constructor(public readonly status: number) { super(`HTTP ${status}`); }
}

async function demo(): Promise<void> {
  const retrier = new Retrier({
    attempts: 4,
    delayMs: 50,
    backoffFactor: 2,
    retryIf: (e) => e instanceof HttpError && e.status >= 500, // never retry a 4xx
  });

  let calls = 0;
  const token: string = await retrier.run(async (attempt) => {
    calls++;
    if (attempt < 3) throw new HttpError(503);
    return 'token-abc';
  });
  console.log(token, 'after', calls, 'calls');

  try {
    await retrier.run(async () => { throw new HttpError(401); });
  } catch (e) {
    if (e instanceof RetryError) console.log(e.message, (e.errors[0] as HttpError).status);
  }
}

demo();
