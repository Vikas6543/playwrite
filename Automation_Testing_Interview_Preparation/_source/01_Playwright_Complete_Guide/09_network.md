# Network Interception and Mocking

Playwright sits between the browser and the network, so a test can **observe**, **modify**, **mock** or **block** any HTTP request the page makes. This is one of its biggest advantages over Selenium.

| Goal | API |
|---|---|
| Wait for a specific call | `page.waitForResponse()`, `page.waitForRequest()` |
| Observe all traffic | `page.on('request' / 'response' / 'requestfailed')` |
| Return fake data | `route.fulfill()` |
| Change the request on its way out | `route.continue({ headers, postData, url, method })` |
| Change the real response | `route.fetch()` + `route.fulfill({ response, json })` |
| Block resources | `route.abort()` |
| Replay recorded traffic | `page.routeFromHAR()` |
| Mock WebSockets | `page.routeWebSocket()` (1.48+) |

## Mocking a response

```ts
test('shows an empty state when there are no orders', async ({ page }) => {
  await page.route('**/api/orders', async (route) => {
    await route.fulfill({ json: [] });                      // status 200, JSON content type
  });
  await page.goto('/orders');
  await expect(page.getByText('You have no orders yet')).toBeVisible();
});

test('shows an error banner when the API fails', async ({ page }) => {
  await page.route('**/api/orders', (route) =>
    route.fulfill({ status: 500, json: { message: 'Internal Server Error' } }));
  await page.goto('/orders');
  await expect(page.getByRole('alert')).toHaveText(/something went wrong/i);
});
```

> [!WARNING] Register routes **before** the page makes the request — usually before `page.goto()`. A route added after the call has already happened has no effect on it.

## Modifying a real response

```ts
test('long product names do not break the card layout', async ({ page }) => {
  await page.route('**/api/products*', async (route) => {
    const response = await route.fetch();                 // the real call to the server
    const products = await response.json();
    products[0].name = 'Ultra Mega Wireless Ergonomic Bluetooth Keyboard With Backlight '.repeat(3);
    await route.fulfill({ response, json: products });     // keep status and headers, change the body
  });
  await page.goto('/products');
  await expect(page.getByTestId('product-card').first()).toHaveScreenshot();
});
```

This is "partial mocking": real backend data with one edge case injected. It's ideal for testing UI edge cases (long text, zero values, missing optional fields) that are hard to create in a shared environment.

## Modifying requests, blocking resources

```ts
// add a header to every API call
await page.route('**/api/**', (route) =>
  route.continue({ headers: { ...route.request().headers(), 'x-feature-flag': 'new-checkout' } }));

// block images and fonts to speed up a non-visual test
await page.route(/\.(png|jpe?g|webp|woff2?)$/, (route) => route.abort());

// block third-party analytics in every test (put it in an auto fixture)
await context.route(/google-analytics|hotjar|segment/, (route) => route.abort());

// simulate a slow network for one endpoint
await page.route('**/api/search*', async (route) => {
  await new Promise((r) => setTimeout(r, 3000));
  await route.continue();
});

// simulate going offline
await context.setOffline(true);
```

| Route API detail | Notes |
|---|---|
| URL patterns | Glob (`**/api/users/*`), RegExp, or a predicate `(url: URL) => boolean` |
| `page.route` vs `context.route` | Page only vs all pages in the context (including popups) |
| Several matching routes | The **last registered** route runs first; `route.fallback()` passes to the next matching handler |
| Remove | `page.unroute(pattern)`, `page.unrouteAll({ behavior: 'ignoreErrors' })` |
| Only the first N calls | `page.route(url, handler, { times: 1 })` |
| Service workers | Requests made by a service worker can bypass `page.route`. Set `serviceWorkers: 'block'` in `use` when mocking PWAs |

## Waiting for and asserting on network calls

```ts
test('search sends the right query and shows the results', async ({ page }) => {
  await page.goto('/products');

  const requestPromise = page.waitForRequest((req) =>
    req.url().includes('/api/search') && req.method() === 'GET');
  const responsePromise = page.waitForResponse((res) =>
    res.url().includes('/api/search') && res.status() === 200);

  await page.getByRole('searchbox').fill('laptop');
  await page.getByRole('searchbox').press('Enter');

  const request = await requestPromise;
  expect(new URL(request.url()).searchParams.get('q')).toBe('laptop');

  const body = await (await responsePromise).json();
  await expect(page.getByTestId('result')).toHaveCount(body.items.length);
});

test('the submitted form sends the correct payload', async ({ page }) => {
  await page.goto('/register');
  const req = page.waitForRequest('**/api/register');
  await page.getByLabel('Email').fill('asha@test.com');
  await page.getByRole('button', { name: 'Register' }).click();
  expect((await req).postDataJSON()).toMatchObject({ email: 'asha@test.com' });
});
```

## Observing traffic: catching hidden failures

```ts
test('no API call fails while browsing the catalogue', async ({ page }) => {
  const failures: string[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 400) failures.push(`${res.status()} ${res.url()}`);
  });
  page.on('requestfailed', (req) => failures.push(`FAILED ${req.url()} ${req.failure()?.errorText}`));

  await page.goto('/catalogue');
  await page.getByRole('link', { name: 'Electronics' }).click();
  await expect(page.getByTestId('product-card').first()).toBeVisible();

  expect(failures).toEqual([]);
});
```

## HAR: record and replay

```ts
// record once against a real backend (then commit the HAR file)
await page.routeFromHAR('hars/products.har', { url: '**/api/**', update: true });

// replay in tests: matching requests are served from the file
await page.routeFromHAR('hars/products.har', { url: '**/api/**', notFound: 'abort' });
```

HAR replay makes UI tests independent of an unstable backend. The risk is **stale mocks**: the real API changes and the UI tests keep passing. Refresh the HARs regularly, and keep contract or API tests (Guide 06) as the guard.

## Mocking WebSockets

```ts
await page.routeWebSocket('wss://example.com/live-prices', (ws) => {
  ws.onMessage((message) => {
    if (message === 'subscribe:AAPL') ws.send(JSON.stringify({ symbol: 'AAPL', price: 190.12 }));
  });
});
await page.goto('/ticker');
await expect(page.getByTestId('price-AAPL')).toHaveText('190.12');
```

## Mock or not?

| Mock the network when... | Use the real backend when... |
|---|---|
| Testing UI states that are hard to create (errors, empty, edge-case data, slow responses) | Running end-to-end journeys that verify integration |
| The backend or a third party is unstable or costs money (payments, SMS) | Verifying that the frontend and backend agree on contracts |
| Isolating frontend tests for fast PR feedback | Running smoke tests after deployment |

> [!INTERVIEW] "We use a mix: most UI component and edge-case tests mock the API with `page.route`. A smaller set of end-to-end journeys runs against the real backend. Contract and API tests make sure our mocks don't drift from reality."

## Question bank: network

### Beginner

### Q1. How do you mock an API response in Playwright?
`await page.route('**/api/users', route => route.fulfill({ json: [...] }))` before the page calls it.

### Q2. How do you wait for an API call triggered by a click?
Create `page.waitForResponse(urlOrPredicate)` before the click, click, then `await` the promise. You can then read `status()` and `json()`.

### Intermediate

### Q3. Difference between `route.continue()`, `route.fulfill()`, `route.abort()` and `route.fallback()`?
- `continue`: sends the request on to the network (optionally modified).
- `fulfill`: answers it with your own response, and the server isn't called.
- `abort`: fails it with a network error.
- `fallback`: hands it to the next matching route handler.

### Q4. How do you test the UI's behaviour when the server returns 500?
Route the endpoint and `fulfill({ status: 500, json: {...} })`, then assert the error message, the retry button, and that the app doesn't crash.

### Q5. How do you verify the request payload sent by a form?
Use `page.waitForRequest(url)` around the submit, then check `request.postDataJSON()` (or `postData()`), `headers()` and `method()`.

### Advanced

### Q6. What's the risk of heavy mocking, and how do you mitigate it?
Mocks can drift from the real API, so tests pass while production breaks. Mitigations:
- contract tests;
- refreshing HAR files on a schedule;
- a set of unmocked end-to-end tests;
- building mocks from real responses (`route.fetch()` + modify).

### Q7. Your `page.route` handler never fires for a PWA. Why?
The service worker is fetching the resource, and those requests can bypass page-level routing. Set `serviceWorkers: 'block'` for those tests, or route at the context level and verify the behaviour.

### Scenario

### Q8. The page makes 40 third-party calls (ads, analytics, chat widget) that make tests slow and flaky. What do you do?
Abort them with `context.route` in an auto fixture (or a global `use` setting). Keep an allow-list of domains you need. This often speeds up tests a lot and removes noise, such as chat widgets covering buttons.

### Q9. How do you test a loading spinner that's only visible for 100 ms in real life?
Delay the response in a route handler (a 2–3 s wait before `route.continue()`). Assert that the spinner is visible, then that it disappears and the data shows up.

### Tricky

### Q10. Two `page.route` handlers match the same URL. Which runs?
The one registered **last** runs first. If it calls `route.fallback()`, the previous one runs.

### Q11. Can `waitForResponse` miss a response?
Yes, if you start waiting after the response already arrived, e.g. you awaited the click first. Always create the promise before triggering the action.

> [!FOLLOWUP] "How do you mock a GraphQL API?" (one endpoint: inspect `route.request().postDataJSON().operationName` and fulfil per operation) - "How do you simulate a network timeout?" (`route.abort('timedout')`) - "How do you capture a HAR of the whole test for debugging?" (`recordHar` context option, or simply use the trace, which includes network data).
