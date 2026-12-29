// Starts the practice API once per worker and points baseURL at it.
import { test as base, expect } from '@playwright/test';
import { startServer } from '../practice-api/server';

export const test = base.extend<{}, { serverURL: string }>({
  serverURL: [async ({}, use) => {
    const server = await startServer();
    await use(server.baseURL);
    await server.close();
  }, { scope: 'worker' }],
  baseURL: async ({ serverURL }, use) => { await use(serverURL); },
});
export { expect };
